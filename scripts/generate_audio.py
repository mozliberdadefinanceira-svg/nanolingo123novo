#!/usr/bin/env python3
"""Generate NanoLingo's bilingual MP3 sprites and its typed asset manifest.

Usage:
  bun scripts/export-audio-plan.ts
  python3 scripts/generate_audio.py
  # upload /tmp/nanolingo-audio/sprites/*.mp3 with lovable-assets
  python3 scripts/generate_audio.py --manifest
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

import edge_tts

ROOT = Path(__file__).resolve().parents[1]
WORK = Path("/tmp/nanolingo-audio")
PLAN = WORK / "plan.json"
SEGMENTS = WORK / "segments"
PCM = WORK / "pcm"
SPRITES = WORK / "sprites"
RATE = 24000
GAP = int(RATE * 0.06)
CLIP_GAP = int(RATE * 0.12)


def voice_for(lang: str) -> str:
    if lang.lower().startswith("en"):
        return "en-US-JennyNeural"
    return "pt-BR-FranciscaNeural" if lang.lower() == "pt-br" else "pt-PT-RaquelNeural"


def segment_id(part: dict) -> str:
    voice = voice_for(part["lang"])
    return hashlib.sha256(f"{voice}\0{part['text']}".encode()).hexdigest()[:24]


def unique_segments(clips: list[dict]) -> dict[str, dict]:
    result = {}
    for clip in clips:
        for part in clip["parts"]:
            sid = segment_id(part)
            result[sid] = {"text": part["text"], "voice": voice_for(part["lang"])}
    return result


async def synthesize_one(semaphore: asyncio.Semaphore, sid: str, part: dict) -> None:
    target = SEGMENTS / f"{sid}.mp3"
    if target.exists() and target.stat().st_size > 500:
        return
    async with semaphore:
        for attempt in range(5):
            try:
                await asyncio.wait_for(
                    edge_tts.Communicate(part["text"], part["voice"], rate="+0%").save(str(target)),
                    timeout=45,
                )
                if target.stat().st_size <= 500:
                    raise RuntimeError("empty audio")
                print(f"audio {sid} {part['voice']}", flush=True)
                return
            except Exception as exc:
                target.unlink(missing_ok=True)
                if attempt == 4:
                    raise RuntimeError(f"Could not synthesize {sid}: {part['text']}") from exc
                await asyncio.sleep(1.5 * (attempt + 1))


async def synthesize_all(segments: dict[str, dict]) -> None:
    semaphore = asyncio.Semaphore(int(os.environ.get("AUDIO_WORKERS", "12")))
    await asyncio.gather(*(synthesize_one(semaphore, sid, part) for sid, part in segments.items()))


def decode_one(item: tuple[str, dict]) -> None:
    sid, _ = item
    source = SEGMENTS / f"{sid}.mp3"
    target = PCM / f"{sid}.raw"
    if target.exists() and target.stat().st_size > RATE:
        return
    subprocess.run([
        "ffmpeg", "-v", "error", "-y", "-i", str(source),
        "-ac", "1", "-ar", str(RATE), "-f", "s16le", str(target),
    ], check=True)


def decode_all(segments: dict[str, dict]) -> None:
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(decode_one, segments.items()))


def pcm_for(sid: str) -> bytes:
    return (PCM / f"{sid}.raw").read_bytes()


def build_sprites(clips: list[dict]) -> list[dict]:
    by_sprite: dict[str, list[dict]] = {}
    for clip in clips:
        by_sprite.setdefault(clip["sprite"], []).append(clip)
    manifest = []
    silence = b"\0\0"
    for sprite, items in sorted(by_sprite.items()):
        output = bytearray()
        for clip in items:
            start = len(output) // 2
            for index, part in enumerate(clip["parts"]):
                if index:
                    output.extend(silence * GAP)
                output.extend(pcm_for(segment_id(part)))
            end = len(output) // 2
            output.extend(silence * CLIP_GAP)
            manifest.append({"key": clip["key"], "sprite": sprite, "start": start / RATE, "end": end / RATE})
        raw = WORK / f"{sprite}.raw"
        raw.write_bytes(output)
        target = SPRITES / f"{sprite}.mp3"
        subprocess.run([
            "ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1",
            "-i", str(raw), "-codec:a", "libmp3lame", "-b:a", "48k", str(target),
        ], check=True)
        raw.unlink()
        print(f"sprite {sprite}: {len(items)} clips, {target.stat().st_size // 1024} KiB", flush=True)
    (WORK / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
    return manifest


def write_manifest() -> None:
    entries = json.loads((WORK / "manifest.json").read_text())
    sprites = sorted({entry["sprite"] for entry in entries})
    imports = []
    mapping = []
    for index, sprite in enumerate(sprites):
        pointer = ROOT / "src" / "assets" / "audio" / f"{sprite}.mp3.asset.json"
        if not pointer.exists():
            raise SystemExit(f"Missing uploaded asset pointer: {pointer}")
        imports.append(f'import audio{index} from "@/assets/audio/{sprite}.mp3.asset.json";')
        mapping.append(f'  "{sprite}": audio{index}.url,')
    rows = "\n".join(
        f'  [{json.dumps(entry["key"], ensure_ascii=False)}, "{entry["sprite"]}", {entry["start"]:.5f}, {entry["end"]:.5f}],'
        for entry in entries
    )
    content = f'''// Generated by scripts/generate_audio.py --manifest; do not edit by hand.
import {{ audioKey, type AudioKeyPart }} from "./audio-key";

{chr(10).join(imports)}

export type RecordedClip = {{ url: string; start: number; end: number }};
const SPRITES: Record<string, string> = {{
{chr(10).join(mapping)}
}};
const CLIPS: Array<[string, string, number, number]> = [
{rows}
];

/** Real bilingual recordings generated in advance; no device speech engine is needed for these turns. */
export const RECORDED_AUDIO: Record<string, RecordedClip> = Object.fromEntries(
  CLIPS.map(([key, sprite, start, end]) => [key, {{ url: SPRITES[sprite]!, start, end }}]),
);

export function recordedClip(parts: AudioKeyPart[], includeDuringTests = false): RecordedClip | undefined {{
  if (!includeDuringTests && typeof window !== "undefined" && (window as unknown as {{ __NANOLINGO_NATIVE_TTS_TEST__?: boolean }}).__NANOLINGO_NATIVE_TTS_TEST__) return undefined;
  return RECORDED_AUDIO[audioKey(parts)];
}}

export function recordedSequence(parts: AudioKeyPart[], includeDuringTests = false): RecordedClip[] | undefined {{
  const exact = recordedClip(parts, includeDuringTests);
  if (exact) return [exact];
  const clips = parts.map((part) => recordedClip([part], includeDuringTests));
  return clips.every((clip): clip is RecordedClip => !!clip) ? clips : undefined;
}}
'''
    (ROOT / "src" / "lib" / "recorded-audio.ts").write_text(content)
    print(f"Wrote {len(entries)} recordings and {len(sprites)} asset imports.")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", action="store_true")
    parser.add_argument("--assemble-only", action="store_true")
    args = parser.parse_args()
    if args.manifest:
        write_manifest()
        return
    if not PLAN.exists():
        raise SystemExit("Run: bun scripts/export-audio-plan.ts")
    clips = json.loads(PLAN.read_text())["clips"]
    segments = unique_segments(clips)
    SEGMENTS.mkdir(parents=True, exist_ok=True)
    PCM.mkdir(parents=True, exist_ok=True)
    SPRITES.mkdir(parents=True, exist_ok=True)
    print(f"{len(clips)} clips; {len(segments)} unique recordings", flush=True)
    if not args.assemble_only:
        asyncio.run(synthesize_all(segments))
        decode_all(segments)
    entries = build_sprites(clips)
    print(f"Done: {len(entries)} clips in {len(set(e['sprite'] for e in entries))} sprites", flush=True)


if __name__ == "__main__":
    main()
