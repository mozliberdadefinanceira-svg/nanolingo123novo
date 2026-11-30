import { speechPrimed } from "./speech";
/** Hands-free practice: one tap unlocks audio + mic for the whole visit, then turns run by themselves. */
let unlocked = false;
const listeners = new Set<() => void>();

/** Open on the next event-loop turn after native speech completion, without an artificial pause. */
export const AUTO_MIC_DELAY = 0;
/** Silent turns before an exercise moves on (teaching steps re-teach instead). */
export const MAX_SILENCES = 3;
/** Calm pause after a silence prompt before the mic reopens, so it never flickers open/closed. */
export const SILENCE_PAUSE = 1500;

/** Spoken praise after a correct automatic turn: pronunciation for repeating, comprehension for meaning. */
export function praiseLine(type: string): string {
  if (type === "sayEn") return "Muito bem! Você pronunciou corretamente!";
  if (type === "sayPt") return "Isso mesmo! Você entendeu o significado. Vamos à próxima!";
  return "Muito bem! Certo.";
}
/** Wrong spoken tries before an exercise reveals the answer and moves on. */
export const MAX_AUTO_MISSES = 2;

export const isHandsFreeUnlocked = () => unlocked;
export function subscribeUnlock(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

/** Must run inside the learner's tap so mobile browsers allow later automatic speech. */
export function unlockHandsFree(primeWithSilence = true) {
  unlocked = true;
  try {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    synth?.resume();
    const Ctx = typeof window !== "undefined" ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined;
    if (Ctx) { const ctx = new Ctx(); void ctx.resume().finally(() => { void ctx.close(); }); }
    // When Começar immediately speaks the tutor instruction, that real utterance is the primer.
    // A silent utterance here would be cancelled at once and can make Android drop the lesson audio.
    if (primeWithSilence && synth && typeof SpeechSynthesisUtterance !== "undefined") {
      const u = new SpeechSynthesisUtterance(" ");
      u.volume = 0;
      synth.speak(u);
    }
  } catch { /* audio unlock is best effort */ }
  listeners.forEach((fn) => fn());
}

export type SilenceAction = "retry" | "reteach" | "advance" | "manual";
/** What an automatic turn does after hearing nothing. Denied mic is the only case that needs the learner's hands. */
export function silenceAction(silences: number, teaching: boolean, error?: string | null): SilenceAction {
  if (error === "not-allowed" || error === "unsupported") return "manual";
  if (silences < MAX_SILENCES) return "retry";
  return teaching ? "reteach" : "advance";
}

/** Whether a wrong automatic try should reveal the answer and move on. */
export const shouldRevealAfterMiss = (misses: number, teaching: boolean) => !teaching && misses >= MAX_AUTO_MISSES;

/** Opening a practice screen with a tap already gives the browser's audio permission: unlock without a second tap. */
export function unlockIfActivated() {
  const activation = typeof navigator !== "undefined" ? (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation : undefined;
  // iPhones need the speech engine itself primed inside a tap; elsewhere any earlier tap is enough.
  const ios = typeof navigator !== "undefined" && /iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (!unlocked && (speechPrimed() || (activation?.hasBeenActive && !ios))) unlockHandsFree();
  return unlocked;
}
