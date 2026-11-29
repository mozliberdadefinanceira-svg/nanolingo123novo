/**
 * Local voice recording (MediaRecorder), never uploaded: powers the offline speaking practice and
 * the voice mirror. Only ever runs when speech recognition is NOT listening — sharing the mic with
 * recognition makes phones report "no-speech".
 */
import { acquireMicrophone, microphoneBusy } from "./microphone";
let lastUrl: string | null = null;
const subs = new Set<() => void>();
export const lastRecording = () => lastUrl;
export const subscribeRecording = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; };
/** Forget the previous take so a mirror never shows a recording of another word. */
export function clearRecording() {
  if (!lastUrl) return;
  URL.revokeObjectURL(lastUrl); lastUrl = null; subs.forEach((s) => s());
}
export const recorderSupported = () =>
  typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

export type RecordedTake = { seconds: number; url: string | null; blob: Blob | null };
export type Recording = { ready: Promise<boolean>; stop: () => Promise<RecordedTake> };

export function startRecording(onLevel?: (level: number) => void): Recording {
  let started = Date.now();
  // Capsules never steal the mic from an exercise; an exercise may take it back from a capsule.
  const release = microphoneBusy() ? null : acquireMicrophone(() => { try { recorder?.stop(); } catch { /* inactive */ } cleanup(); });
  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  const chunks: Blob[] = [];
  let audio: AudioContext | null = null; let raf = 0;
  let stopped: Promise<RecordedTake> | null = null;
  const cleanup = () => {
    cancelAnimationFrame(raf); void audio?.close().catch(() => {}); onLevel?.(0);
    stream?.getTracks().forEach((t) => t.stop());
    release?.();
  };
  const ready = (async () => {
    try {
      if (!release || !recorderSupported()) { cleanup(); return false; }
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      recorder.start();
      started = Date.now();
      if (onLevel && typeof AudioContext !== "undefined") {
        audio = new AudioContext(); const an = audio.createAnalyser(); an.fftSize = 256;
        audio.createMediaStreamSource(stream).connect(an);
        const buf = new Uint8Array(an.frequencyBinCount);
        const tick = () => { an.getByteTimeDomainData(buf); let sum = 0; for (const v of buf) sum += ((v - 128) / 128) ** 2; onLevel(Math.min(1, Math.sqrt(sum / buf.length) * 4)); raf = requestAnimationFrame(tick); };
        tick();
      }
      return true;
    } catch { cleanup(); return false; /* mic busy or denied */ }
  })();
  const stop = (): Promise<RecordedTake> => {
    if (stopped) return stopped;
    stopped = (async () => {
      await ready;
      const seconds = Math.min(30, (Date.now() - started) / 1000);
      let blob: Blob | null = null;
      const current = recorder;
      if (current && current.state !== "inactive") {
        await new Promise<void>((res) => { current.onstop = () => res(); current.stop(); });
        if (chunks.length) {
          if (lastUrl) URL.revokeObjectURL(lastUrl);
          blob = new Blob(chunks, { type: current.mimeType });
          lastUrl = URL.createObjectURL(blob);
          subs.forEach((s) => s());
        }
      }
      cleanup();
      return { seconds, url: blob ? lastUrl : null, blob };
    })();
    return stopped;
  };
  return { ready, stop };
}
