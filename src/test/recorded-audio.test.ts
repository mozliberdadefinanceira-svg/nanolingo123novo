import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ALL_WORDS, LEVELS, ptOf, type Locale } from "@/lib/content";
import { lessonInstruction } from "@/lib/guidance";
import { recordedClip, recordedSequence, RECORDED_AUDIO } from "@/lib/recorded-audio";
import { playRecordedClip } from "@/lib/recorded-player";
import { speakGuided, speakSequence } from "@/lib/speech";
import { audioKey } from "@/lib/audio-key";
import { greetingText } from "@/lib/greeting";
import { WELCOME_STEPS } from "@/lib/welcome";
import { SCENARIOS } from "@/lib/dialogs";
import { pronunciationTokens } from "@/lib/pronunciation";

class FakeAudio {
  static instances: FakeAudio[] = [];
  url: string;
  preload = "";
  playbackRate = 1;
  currentTime = 0;
  paused = true;
  onloadedmetadata: (() => void) | null = null;
  onplaying: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  play = vi.fn(async () => { this.paused = false; this.onplaying?.(); });
  pause = vi.fn(() => { this.paused = true; });
  constructor(url: string) { this.url = url; FakeAudio.instances.push(this); }
}

beforeEach(() => { vi.useFakeTimers(); FakeAudio.instances = []; vi.stubGlobal("Audio", FakeAudio); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("recorded bilingual lessons", () => {
  it("has a complete recording for every automatic lesson step in both support languages", () => {
    for (const locale of ["mz", "br"] as Locale[]) {
      for (const word of LEVELS.flatMap((level) => level.topics.flatMap((topic) => topic.words))) {
        for (const type of ["sayEn", "sayPt", "listen", "inverted"]) {
          expect(recordedSequence(lessonInstruction(type, word, locale, true), true), `${locale} ${type} ${word.id}`).toBeDefined();
        }
        expect(recordedClip([{ text: word.en, lang: "en-US" }], true), word.id).toBeDefined();
        expect(recordedClip([{ text: ptOf(word, locale), lang: locale === "br" ? "pt-BR" : "pt-PT" }], true), `${locale} ${word.id}`).toBeDefined();
        if (locale === "mz") for (const token of pronunciationTokens(word.en)) expect(recordedClip([{ text: token.text, lang: "en-US" }], true), `${word.id} token ${token.text}`).toBeDefined();
      }
    }
  });

  it("builds manual guidance from recorded parts instead of device speech", () => {
    const word = LEVELS[0]!.topics[0]!.words[0]!;
    const parts = lessonInstruction("sayPt", word, "mz", false);
    expect(recordedSequence(parts, true)).toHaveLength(parts.length);
  });

  it("has recorded welcomes, onboarding replies and dialog turns", () => {
    for (const lang of ["pt-PT", "pt-BR"]) {
      for (const kind of ["first", "daily", "away"] as const) expect(recordedClip([{ text: greetingText(kind, { streakDays: 0, spokenMinutes: 0, review: 0 }), lang }], true)).toBeDefined();
      for (const step of WELCOME_STEPS) for (const option of step.options) expect(recordedClip([{ text: option.reply, lang }], true)).toBeDefined();
      for (const scenario of SCENARIOS) for (const turn of scenario.turns) expect(recordedClip([
        { text: "Ouve a outra pessoa em inglês.", lang }, { text: turn.partner, lang: "en-US" }, { text: "Agora responde em inglês.", lang },
      ], true)).toBeDefined();
    }
  });

  it("plays only the selected sprite range and reports its real end", async () => {
    const end = vi.fn(); const start = vi.fn();
    playRecordedClip({ url: "/lesson.mp3", start: 2, end: 3 }, { onStart: start, onEnd: end });
    const audio = FakeAudio.instances[0]!;
    audio.onloadedmetadata?.();
    await Promise.resolve();
    expect(audio.currentTime).toBe(2);
    expect(start).toHaveBeenCalledOnce();
    audio.currentTime = 3.03;
    vi.advanceTimersByTime(20);
    expect(end).toHaveBeenCalledOnce();
    expect(audio.pause).toHaveBeenCalled();
  });

  it("stops without completing when the learner leaves the screen", async () => {
    const end = vi.fn();
    const stop = playRecordedClip({ url: "/lesson.mp3", start: 0, end: 2 }, { onEnd: end });
    const audio = FakeAudio.instances[0]!;
    audio.onloadedmetadata?.(); await Promise.resolve();
    stop();
    audio.currentTime = 3; vi.advanceTimersByTime(100);
    expect(end).not.toHaveBeenCalled();
  });

  it("resumes blocked welcome audio on the first tap without native speech", async () => {
    const started = vi.fn(); const failed = vi.fn();
    playRecordedClip({ url: "/welcome.mp3", start: 2, end: 3 }, { onStart: started, onError: failed });
    const audio = FakeAudio.instances[0]!;
    audio.play.mockRejectedValueOnce(Object.assign(new Error("Autoplay blocked"), { name: "NotAllowedError" })).mockResolvedValue(undefined);
    audio.onloadedmetadata?.(); await Promise.resolve(); await Promise.resolve();
    expect(failed).not.toHaveBeenCalled();
    document.dispatchEvent(new Event("pointerdown"));
    await Promise.resolve();
    audio.onplaying?.();
    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(started).toHaveBeenCalledOnce();
    expect(failed).not.toHaveBeenCalled();
  });

  it("reports a missing file instead of simulating successful speech", () => {
    const error = vi.fn(); const end = vi.fn();
    playRecordedClip({ url: "/missing.mp3", start: 0, end: 2 }, { onError: error, onEnd: end });
    FakeAudio.instances[0]!.onerror?.();
    expect(error).toHaveBeenCalledOnce(); expect(end).not.toHaveBeenCalled();
  });

  it("uses a recording instead of device speech and completes only after playback", async () => {
    const parts = [{ text: "Recorded test", lang: "en-US" }, { text: "Explicação gravada", lang: "pt-PT" }];
    const key = audioKey(parts);
    RECORDED_AUDIO[key] = { url: "/recorded.mp3", start: 0, end: 1 };
    (window as unknown as { __NANOLINGO_NATIVE_TTS_TEST__: boolean }).__NANOLINGO_NATIVE_TTS_TEST__ = false;
    const native = vi.fn();
    vi.stubGlobal("speechSynthesis", { speak: native, cancel: vi.fn(), resume: vi.fn(), getVoices: () => [] });
    const end = vi.fn();
    try {
      speakSequence(parts, { onEnd: end });
      expect(native).not.toHaveBeenCalled();
      const audio = FakeAudio.instances[0]!;
      audio.onloadedmetadata?.(); await Promise.resolve();
      expect(end).not.toHaveBeenCalled();
      audio.currentTime = 1.03; vi.advanceTimersByTime(20);
      expect(end).toHaveBeenCalledOnce();
    } finally {
      delete RECORDED_AUDIO[key];
      (window as unknown as { __NANOLINGO_NATIVE_TTS_TEST__: boolean }).__NANOLINGO_NATIVE_TTS_TEST__ = true;
    }
  });

  it("uses one full recording in normal pronunciation mode", async () => {
    const text = "Recorded normal phrase";
    const key = audioKey([{ text, lang: "en-US" }]);
    RECORDED_AUDIO[key] = { url: "/normal.mp3", start: 0, end: 1 };
    (window as unknown as { __NANOLINGO_NATIVE_TTS_TEST__: boolean }).__NANOLINGO_NATIVE_TTS_TEST__ = false;
    const end = vi.fn();
    try {
      speakGuided(text, { mode: "normal", onWord: () => {}, onEnd: end });
      const audio = FakeAudio.instances[0]!;
      audio.onloadedmetadata?.(); await Promise.resolve();
      expect(audio.play).toHaveBeenCalled();
      expect(audio.playbackRate).toBe(1);
      audio.currentTime = 1.03; vi.advanceTimersByTime(20);
      expect(end).toHaveBeenCalledOnce();
    } finally {
      delete RECORDED_AUDIO[key];
      (window as unknown as { __NANOLINGO_NATIVE_TTS_TEST__: boolean }).__NANOLINGO_NATIVE_TTS_TEST__ = true;
    }
  });

  it("uses recordings for word-by-word pronunciation mode", async () => {
    const words = ["Recorded", "words"];
    for (const word of words) RECORDED_AUDIO[audioKey([{ text: word, lang: "en-US" }])] = { url: `/${word}.mp3`, start: 0, end: 1 };
    (window as unknown as { __NANOLINGO_NATIVE_TTS_TEST__: boolean }).__NANOLINGO_NATIVE_TTS_TEST__ = false;
    const end = vi.fn(); const highlighted: number[] = [];
    try {
      speakGuided(words.join(" "), { mode: "paused", onWord: (index) => { if (index !== null) highlighted.push(index); }, onEnd: end });
      for (let index = 0; index < words.length; index++) {
        const audio = FakeAudio.instances[index]!;
        audio.onloadedmetadata?.(); await Promise.resolve();
        audio.currentTime = 1.03; vi.advanceTimersByTime(20);
        if (index + 1 < words.length) vi.advanceTimersByTime(140);
      }
      expect(FakeAudio.instances).toHaveLength(2);
      expect(highlighted).toEqual([0, 1]);
      expect(end).toHaveBeenCalledOnce();
    } finally {
      for (const word of words) delete RECORDED_AUDIO[audioKey([{ text: word, lang: "en-US" }])];
      (window as unknown as { __NANOLINGO_NATIVE_TTS_TEST__: boolean }).__NANOLINGO_NATIVE_TTS_TEST__ = true;
    }
  });

  it("keeps the generated manifest free of accidental duplicate keys", () => {
    expect(Object.keys(RECORDED_AUDIO).length).toBeGreaterThan(4000);
    expect(ALL_WORDS.length).toBeGreaterThanOrEqual(380);
  });
});
