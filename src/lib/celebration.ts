import { sfx, type Sfx } from "@/lib/speech";

/** Vibration patterns (ms). Silently ignored where navigator.vibrate is missing (iOS). */
export const HAPTICS = { tap: [15], combo: [20, 40, 30], triumph: [60, 50, 60, 50, 160] } as const;
export function vibrate(kind: keyof typeof HAPTICS) {
  try { if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate([...HAPTICS[kind]]); } catch { /* ignore */ }
}

/** Rising pitch with the streak: each correct answer in a row sounds a step higher (capped). */
export function streakPitch(combo: number): number {
  return 523 * Math.pow(2, Math.min(Math.max(combo - 1, 0), 12) / 12);
}

let ctx: AudioContext | undefined;
export function risingTone(combo: number) {
  try {
    ctx ??= new AudioContext();
    const base = streakPitch(combo);
    [base, base * 1.25, base * 1.5].forEach((f, i) => {
      const o = ctx!.createOscillator(); const g = ctx!.createGain();
      o.type = "triangle"; o.frequency.value = f;
      const t = ctx!.currentTime + i * 0.06;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + 0.24);
    });
  } catch { /* ignore */ }
}

/** Feedback for a correct answer in a row: rising tone, flames from 3x, gentle buzz. */
export function streakFeedback(combo: number, milestone: boolean) {
  if (milestone) sfx("combo" as Sfx); else risingTone(combo);
  vibrate(combo >= 3 ? "combo" : "tap");
}
