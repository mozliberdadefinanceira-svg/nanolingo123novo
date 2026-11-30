import { type Locale } from "./content";
import { acquireMicrophone } from "./microphone";
import { recordedClip, recordedSequence, type RecordedClip } from "./recorded-audio";
import { playRecordedClip } from "./recorded-player";

export function normalize(s: string, opts: { ignoreArticles?: boolean } = {}) {
  const normalized = s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  // Preserve standalone articles and normalisation used outside answer matching.
  return opts.ignoreArticles ? normalized.replace(/^(?:a|an|the|o|os|as|um|uma|uns|umas)\s+/, "") : normalized;
}

function lev(a: string, b: string) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min((previous[j] ?? 0) + 1, (current[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length] ?? a.length;
}

/** Bounded, directional Web Speech transcriptions, not pronunciation teaching guides. */
const RECOGNITION_VARIANTS: Record<string, string[]> = {
  bed: ["bad", "bédi", "bedi", "bet", "bread"], key: ["ki", "kee", "qui", "kay", "kei", "quii", "kiy", "keys", "chi"],
  cama: ["calma", "chama"], chave: ["xave", "chavi", "xavi"],
  "cell phone": ["cellphone", "cel phone", "sel foun", "sell phone"],
  phone: ["fone", "foun"], water: ["woter", "uóter", "uóder", "wader"],
  telemovel: ["tele móvel", "telemovel"], celular: ["celula", "selular"],
  agua: ["água", "agua", "águah"],
  cup: ["cupi", "copi", "cap", "kup"], hi: ["rai", "hai", "rái", "high"], yes: ["iés", "ies", "yeah"],
  no: ["nou", "know"], bus: ["bas", "bâs", "buss"], tea: ["ti", "tee", "t", "tii"], milk: ["miuk", "milki"],
  rice: ["raice", "rais"], bag: ["bégui", "beg"], book: ["buk", "buqui"], car: ["car", "kar", "cár"],
  dog: ["dogui", "dóg"], cat: ["két", "kat", "quet"], sit: ["siti"], help: ["rélpi", "help me"],
  hot: ["hóti", "hóte"], bye: ["bai", "by", "buy"], name: ["neime", "neim"], home: ["roume", "houm"],
};

/** Portuguese-speaker phonetic key: c/k/q, ç/ss/s, ph/f, doubled letters and weak final vowels. */
export function phoneticKey(text: string): string {
  // "ç" sounds like "s": convert before normalize() strips the cedilla to "c".
  return normalize(text.replace(/[çÇ]/g, "s"), { ignoreArticles: true }).split(" ").map((w) => {
    let k = w.replace(/ph/g, "f").replace(/qu(?=[ei])/g, "k").replace(/q/g, "k")
      .replace(/c(?=[ei])/g, "s").replace(/ck/g, "k").replace(/c/g, "k").replace(/z(?=$)/g, "s")
      .replace(/([a-z])\1+/g, "$1");
    // Epenthetic final vowel: "bedi" -> "bed", "cupi" -> "cup" (needs a consonant before it).
    if (k.length >= 3) k = k.replace(/([bcdfgkptv])[iue]$/, "$1");
    return k;
  }).join(" ");
}

export function recognitionAlternatives(text: string): string[] {
  return RECOGNITION_VARIANTS[normalize(text, { ignoreArticles: true })] ?? [];
}

function exactAnswer(heard: string, accepted: string): boolean {
  const variants = [accepted, ...recognitionAlternatives(accepted)]
    .map((value) => normalize(value, { ignoreArticles: true })).filter(Boolean);
  return variants.some((value) => heard === value || ` ${heard} `.includes(` ${value} `));
}

/** True when any heard alternative matches any accepted answer (tolerant to small slips). */
export function isMatch(heard: string[], accepted: string[], opts: { teaching?: boolean } = {}) {
  const threshold = opts.teaching ? 0.55 : 0.7;
  return heard.some((h) => {
    const nh = normalize(h, { ignoreArticles: true });
    if (!nh) return false;
    return accepted.some((a) => {
      const na = normalize(a, { ignoreArticles: true });
      if (!na) return false;
      if (exactAnswer(nh, na) || phoneticKey(h) === phoneticKey(a)) return true;
      return closeness(h, a) >= threshold;
    });
  });
}

export type MatchKind = "exact" | "close" | "wrong";
const similarity = (a: string, b: string) => 1 - lev(a, b) / Math.max(a.length, b.length, 1);
/** Best of spelling and Portuguese-speaker phonetic similarity, so near-misses by accent still count. */
function closeness(h: string, a: string) {
  const nh = normalize(h, { ignoreArticles: true }), na = normalize(a, { ignoreArticles: true });
  return Math.max(similarity(nh, na), similarity(phoneticKey(h), phoneticKey(a)));
}

/** exact = accepted; close = nearly identical (ask learner to confirm); wrong = unrelated. */
export function matchKind(heard: string[], accepted: string[]): MatchKind {
  let best = 0;
  for (const h of heard) {
    const nh = normalize(h, { ignoreArticles: true });
    if (!nh) continue;
    for (const a of accepted) {
      const na = normalize(a, { ignoreArticles: true });
      if (!na) continue;
      if (exactAnswer(nh, na) || phoneticKey(h) === phoneticKey(a)) return "exact";
      best = Math.max(best, closeness(h, a));
    }
  }
  // Learners are rewarded for a recognisable attempt: "close" counts as correct in every practice path.
  if (best >= 0.8) return "exact";
  return best >= 0.5 ? "close" : "wrong";
}

let speechRun = 0;
let stopRecorded: (() => void) | undefined;
const waitingVoices = new Set<() => void>();
let speechActive = false;
const speechSubscribers = new Set<() => void>();
export const isSpeechActive = () => speechActive;
export const subscribeSpeech = (listener: () => void) => { speechSubscribers.add(listener); return () => { speechSubscribers.delete(listener); }; };
function setSpeechActive(active: boolean) {
  speechActive = active;
  speechSubscribers.forEach((listener) => listener());
}

function newSpeechRun() {
  speechRun++;
  stopRecorded?.();
  stopRecorded = undefined;
  setSpeechActive(false);
  waitingVoices.forEach((stop) => stop());
  waitingVoices.clear();
  return speechRun;
}

function americanVoice(synth: SpeechSynthesis, lang: string) {
  const voices = synth.getVoices();
  const tag = (voice: SpeechSynthesisVoice) => voice.lang.replace(/_/g, "-").toLowerCase();
  const requested = lang.toLowerCase();
  return voices.find((voice) => tag(voice) === requested) ??
    (requested.startsWith("pt") ? voices.find((voice) => tag(voice) === "pt-br") : undefined) ??
    voices.find((voice) => tag(voice).split("-")[0] === requested.split("-")[0]);
}

function utterance(text: string, synth: SpeechSynthesis, rate: number, lang = "en-US") {
  const u = new SpeechSynthesisUtterance(text);
  // Android can synthesise pt-BR without listing voices, but often cannot synthesise pt-PT.
  u.lang = lang.toLowerCase().startsWith("pt") ? "pt-BR" : lang;
  u.rate = rate;
  const voice = americanVoice(synth, lang);
  if (voice) { u.voice = voice; u.lang = voice.lang.replace(/_/g, "-"); }
  return u;
}

/** Portuguese must never fall through to the device's default English voice. */
/** Chrome garbage-collects unreferenced utterances and then never fires onend: keep them alive. */
const liveUtterances = new Set<SpeechSynthesisUtterance>();
function queueSpeech(synth: SpeechSynthesis, audio: SpeechSynthesisUtterance, run: number, failed?: () => void) {
  liveUtterances.add(audio);
  if (liveUtterances.size > 20) liveUtterances.delete(liveUtterances.values().next().value as SpeechSynthesisUtterance);
  const start = audio.onstart;
  const end = audio.onend;
  const error = audio.onerror;
  audio.onstart = (event) => { if (run === speechRun) { setSpeechActive(true); start?.call(audio, event); } };
  audio.onend = (event) => { if (run === speechRun) { setSpeechActive(false); end?.call(audio, event); } };
  audio.onerror = (event) => { if (run === speechRun) { setSpeechActive(false); error?.call(audio, event); failed?.(); } };
  const portuguese = audio.lang.toLowerCase().startsWith("pt");
  const play = () => {
    if (run !== speechRun) return false;
    // utterance() already resolved the voice; preserve explicit pt-BR recovery tags.
    if (portuguese) window.dispatchEvent(new CustomEvent("nanolingo:portuguese-voice", { detail: true }));
    try { synth.resume(); } catch { /* ignore */ }
    synth.speak(audio);
    return true;
  };
  if (play()) return;
  let timer: ReturnType<typeof setTimeout>;
  const cleanup = () => {
    clearTimeout(timer);
    synth.removeEventListener("voiceschanged", ready);
    waitingVoices.delete(cleanup);
  };
  const ready = () => { if (run !== speechRun || play()) cleanup(); };
  // Voices can arrive after hydration, especially on Android. Preserve other listeners.
  synth.addEventListener("voiceschanged", ready);
  waitingVoices.add(cleanup);
  timer = setTimeout(() => {
    cleanup();
    if (run !== speechRun || play()) return;
    // Many Android browsers never list their voices (getVoices() stays empty) yet speak fine
    // when the utterance carries a Portuguese language tag: let the engine choose its voice.
    if (portuguese && synth.getVoices().length === 0) { synth.speak(audio); return; }
    // Keep the visible guidance; do not substitute an English voice or skip into an example.
    window.dispatchEvent(new CustomEvent("nanolingo:portuguese-voice", { detail: false }));
    failed?.();
  }, synth.getVoices().length === 0 ? 1500 : 5000);
  ready();
}

/** Chrome on Android silently drops an utterance spoken soon after cancel(). */
export const CANCEL_GAP_MS = 250;
/** An utterance that has not started by now was dropped by the engine. */
export const SPEECH_STALL_MS = 2000;
let lastCancel = -Infinity;
function hardCancel(synth: SpeechSynthesis) { synth.cancel(); lastCancel = Date.now(); }
function afterCancel(synth: SpeechSynthesis, run: number, start: () => void) {
  const busy = synth.speaking || synth.pending;
  if (busy) hardCancel(synth);
  try { synth.resume(); } catch { /* ignore */ }
  // Any cancel() moments ago (here, or by a screen that just closed) would make Android drop this speech.
  const wait = CANCEL_GAP_MS - (Date.now() - lastCancel);
  if (wait <= 0) { start(); return; }
  setTimeout(() => { if (run === speechRun) start(); }, wait);
}

export function speak(text: string, opts: { slow?: boolean; lang?: string } = {}) {
  if (typeof window === "undefined") return;
  const recorded = typeof Audio === "undefined" ? undefined : recordedClip([{ text, lang: opts.lang ?? "en-US" }]);
  if (recorded) {
    const run = newSpeechRun();
    const stop = playRecordedClip(recorded, {
      rate: opts.slow ? 0.62 : 1,
      onStart: () => { if (run === speechRun) setSpeechActive(true); },
      onEnd: () => { if (run === speechRun) { stopRecorded = undefined; setSpeechActive(false); } },
      onError: () => { if (run === speechRun) { stopRecorded = undefined; speakNative(text, opts); } },
    });
    stopRecorded = stop;
    return;
  }
  speakNative(text, opts);
}

function speakNative(text: string, opts: { slow?: boolean; lang?: string } = {}) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  const run = newSpeechRun();
  afterCancel(synth, run, () => queueSpeech(synth, utterance(text, synth, opts.slow ? 0.55 : 0.95, opts.lang), run));
}

export type SpokenPart = { text: string; lang: string; slow?: boolean };
export const speechRevision = () => speechRun;

export function cancelSpeech() {
  newSpeechRun();
  // cancel() on an idle engine makes Android drop the next utterance: only stop real audio.
  const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
  if (synth && (synth.speaking || synth.pending || typeof synth.speaking !== "boolean")) hardCancel(synth);
}

/** Prefer a real recording for the whole bilingual turn; native speech remains the fallback for personalised text. */
export function speakSequence(parts: SpokenPart[], callbacks: { onEnd?: () => void; onError?: () => void } = {}): () => void {
  const recorded = typeof window === "undefined" || typeof Audio === "undefined" ? undefined : recordedSequence(parts);
  if (recorded?.length) {
    const run = newSpeechRun();
    let stopped = false;
    let stopCurrent = () => {};
    let fallbackStop: (() => void) | undefined;
    const playAt = (index: number) => {
      const clip = recorded[index];
      if (!clip || stopped || run !== speechRun) {
        if (!stopped && run === speechRun) { stopRecorded = undefined; setSpeechActive(false); callbacks.onEnd?.(); }
        return;
      }
      stopCurrent = playRecordedClip(clip, {
        onStart: () => { if (run === speechRun && !stopped) setSpeechActive(true); },
        onEnd: () => { if (run === speechRun && !stopped) playAt(index + 1); },
        onError: () => { if (run === speechRun && !stopped) { stopped = true; stopRecorded = undefined; fallbackStop = speakSequenceNative(parts, callbacks); } },
      });
      stopRecorded = stopCurrent;
    };
    playAt(0);
    return () => { stopped = true; stopCurrent(); fallbackStop?.(); if (run === speechRun) cancelSpeech(); };
  }
  return speakSequenceNative(parts, callbacks);
}

/** Native fallback: keep Portuguese instructions and English examples in order, without overlapping voices. */
function speakSequenceNative(parts: SpokenPart[], callbacks: { onEnd?: () => void; onError?: () => void } = {}): () => void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) { callbacks.onError?.(); return () => {}; }
  // Consecutive phrases in one language form one utterance in the fallback, avoiding language-switch stalls.
  parts = parts.reduce<SpokenPart[]>((merged, part) => {
    const previous = merged.at(-1);
    if (previous && previous.lang === part.lang && previous.slow === part.slow) previous.text += ` ${part.text}`;
    else merged.push({ ...part });
    return merged;
  }, []);
  const synth = window.speechSynthesis;
  const run = newSpeechRun();
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  let finished = false;
  const fail = () => {
    clearTimeout(watchdog);
    if (run !== speechRun || finished) return;
    finished = true;
    // Never skip a silent explanation and report success: only real onend unlocks the mic.
    cancelSpeech(); callbacks.onError?.();
  };
  const next = (index: number, attempt = 0) => {
    if (run !== speechRun || finished) return;
    const part = parts[index];
    if (!part) { finished = true; clearTimeout(watchdog); callbacks.onEnd?.(); return; }
    const fallback = attempt > 0 && part.lang.toLowerCase().startsWith("pt");
    const audio = utterance(part.text, synth, part.slow ? 0.55 : 0.95, fallback ? "pt-BR" : part.lang);
    if (fallback && !synth.getVoices().some((voice) => voice.lang.replace(/_/g, "-").toLowerCase() === "pt-br")) {
      audio.voice = null; audio.lang = "pt-BR";
    }
    let started = false;
    let settled = false;
    const recover = () => {
      if (run !== speechRun || settled || finished) return;
      settled = true;
      clearTimeout(watchdog);
      if (attempt > 0) { fail(); return; }
      // Retry this same sentence (pt-BR for Portuguese), not the next one.
      hardCancel(synth);
      try { synth.resume(); } catch { /* recovery remains bounded */ }
      setTimeout(() => next(index, attempt + 1), CANCEL_GAP_MS);
    };
    clearTimeout(watchdog);
    watchdog = setTimeout(() => { if (!started) recover(); }, SPEECH_STALL_MS);
    audio.onstart = () => { if (settled) return; started = true; clearTimeout(watchdog); watchdog = setTimeout(recover, Math.max(8000, part.text.length * 150)); };
    audio.onend = () => {
      if (settled) return;
      settled = true; clearTimeout(watchdog);
      // Leave the native onend callback before switching voices; no audible pause or cancel().
      if (index + 1 === parts.length) next(index + 1);
      else setTimeout(() => next(index + 1), 0);
    };
    try { queueSpeech(synth, audio, run, recover); } catch { recover(); }
  };
  afterCancel(synth, run, () => next(0));
  return () => { clearTimeout(watchdog); if (run === speechRun) cancelSpeech(); };
}

export type PlaybackMode = "normal" | "paused" | "ultraSlow";

/** Ultra-slow ("câmera lenta") settings: very slow rate and a clear silence between words. */
export const ULTRA_SLOW_RATE = 0.4;
export const ULTRA_SLOW_PAUSE_MS = 700;

/** Speak immediately from the click handler and report the active word for visual karaoke. */
export function speakGuided(text: string, opts: {
  mode: PlaybackMode;
  onWord: (index: number | null) => void;
  onEnd: () => void;
}): () => void {
  if (typeof window !== "undefined" && typeof Audio !== "undefined") {
    const words = text.trim().split(/\s+/).filter(Boolean);
    const full = opts.mode === "normal" ? recordedClip([{ text, lang: "en-US" }]) : undefined;
    const tokens = opts.mode === "normal" ? undefined : words.map((word) => recordedClip([{ text: word, lang: "en-US" }]));
    if (full || (tokens?.length && tokens.every((clip): clip is RecordedClip => !!clip))) {
      const run = newSpeechRun();
      const timers = new Set<ReturnType<typeof setTimeout>>();
      let current = () => {};
      let fallbackStop: (() => void) | undefined;
      let stopped = false;
      const later = (fn: () => void, delay: number) => {
        const timer = setTimeout(() => { timers.delete(timer); if (!stopped && run === speechRun) fn(); }, delay);
        timers.add(timer);
      };
      const finish = () => {
        if (stopped || run !== speechRun) return;
        stopped = true; timers.forEach(clearTimeout); timers.clear(); stopRecorded = undefined;
        setSpeechActive(false); opts.onWord(null); opts.onEnd();
      };
      const fallback = () => {
        if (stopped || run !== speechRun) return;
        stopped = true; timers.forEach(clearTimeout); timers.clear(); stopRecorded = undefined;
        fallbackStop = speakGuidedNative(text, opts);
      };
      const play = (clip: RecordedClip, index: number) => {
        opts.onWord(index);
        current = playRecordedClip(clip, {
          rate: opts.mode === "ultraSlow" ? 0.62 : opts.mode === "paused" ? 0.82 : 1,
          onStart: () => { if (!stopped && run === speechRun) setSpeechActive(true); },
          onEnd: () => {
            if (stopped || run !== speechRun) return;
            if (tokens && index + 1 < tokens.length) {
              const next = tokens[index + 1];
              if (next) later(() => play(next, index + 1), opts.mode === "ultraSlow" ? ULTRA_SLOW_PAUSE_MS : 140);
            } else finish();
          },
          onError: fallback,
        });
        stopRecorded = current;
      };
      if (full) {
        let elapsed = 0;
        words.forEach((word, index) => {
          if (index > 0) later(() => opts.onWord(index), elapsed);
          elapsed += Math.max(360, word.length * 85);
        });
        play(full, 0);
      } else if (tokens?.[0]) play(tokens[0], 0);
      return () => { stopped = true; timers.forEach(clearTimeout); timers.clear(); current(); fallbackStop?.(); if (run === speechRun) cancelSpeech(); };
    }
  }
  return speakGuidedNative(text, opts);
}

function speakGuidedNative(text: string, opts: {
  mode: PlaybackMode;
  onWord: (index: number | null) => void;
  onEnd: () => void;
}): () => void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    opts.onEnd();
    return () => {};
  }
  const synth = window.speechSynthesis;
  const run = newSpeechRun();
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const words = text.trim().split(/\s+/).filter(Boolean);
  const active = () => run === speechRun;
  const later = (fn: () => void, delay: number) => {
    const timer = setTimeout(() => { timers.delete(timer); if (active()) fn(); }, delay);
    timers.add(timer);
  };
  const finish = () => {
    if (!active()) return;
    timers.forEach(clearTimeout);
    timers.clear();
    opts.onWord(null);
    opts.onEnd();
  };
  const stop = () => {
    if (run === speechRun) cancelSpeech();
    timers.forEach(clearTimeout);
    timers.clear();
  };

  if (!words.length) { hardCancel(synth); finish(); return stop; }
  // Queue immediately when idle; after interrupting audio, wait the moment Android needs.
  afterCancel(synth, run, () => start());
  return stop;

  function start() {

  if (opts.mode === "paused" || opts.mode === "ultraSlow") {
    const ultra = opts.mode === "ultraSlow";
    let index = 0;
    const nextWord = () => {
      if (!active() || index >= words.length) { finish(); return; }
      opts.onWord(index);
      const word = words[index];
      if (!word) { finish(); return; }
      const u = utterance(word, synth, ultra ? ULTRA_SLOW_RATE : 0.72);
      u.onend = () => { index++; later(nextWord, ultra ? ULTRA_SLOW_PAUSE_MS : 140); };
      u.onerror = finish;
      queueSpeech(synth, u, run);
    };
    nextWord();
  } else {
    const u = utterance(text, synth, 0.95);
    let elapsed = 0;
    words.forEach((word, index) => {
      if (index > 0) later(() => opts.onWord(index), elapsed);
      elapsed += Math.max(360, word.length * 85);
    });
    u.onstart = () => { if (active()) opts.onWord(0); };
    u.onboundary = (event) => {
      if (!active() || typeof event.charIndex !== "number") return;
      let cursor = 0;
      let index = 0;
      words.forEach((word, i) => {
        if (event.charIndex >= cursor) index = i;
        cursor += word.length + 1;
      });
      opts.onWord(index);
    };
    u.onend = finish;
    u.onerror = finish;
    opts.onWord(0);
    queueSpeech(synth, u, run);
  }
  }
}

export const recognitionSupported = () =>
  typeof window !== "undefined" && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

export const speechLang = (target: "en" | "pt", loc: Locale) =>
  target === "en" ? "en-US" : loc === "br" ? "pt-BR" : "pt-PT";

export type ListenError = "no-speech" | "not-allowed" | "audio-capture" | "network" | "offline" | "language" | "unsupported" | "other";
export type ListenOpts = { onInterim?: (text: string) => void; onSpeech?: (speaking: boolean) => void; onError?: (e: ListenError) => void; onReady?: (ready: boolean) => void; silenceMs?: number; maxMs?: number; startGraceMs?: number };

/** Joins each final segment's k-th alternative into whole-utterance alternatives. */
export function combineAlternatives(segments: string[][]): string[] {
  const max = Math.max(0, ...segments.map((s) => s.length));
  const out: string[] = [];
  for (let k = 0; k < max; k++) out.push(segments.map((s) => s[k] ?? s[0] ?? "").join(" ").replace(/\s+/g, " ").trim());
  return [...new Set(out.filter(Boolean))];
}

/** Phones and tablets: continuous recognition is unreliable on mobile WebKit/Chrome, so use one sentence per session there. */
export const isMobileDevice = () => typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

/** Time the learner gets to start speaking before an early "no-speech" is accepted. */
export const START_GRACE_MS = 5000;

/**
 * Second language to try when the first attempt heard nothing: Android devices often lack the
 * en-US or pt-PT voice pack but have the generic "en" or pt-BR one. Plain silence only retries
 * when the engine gave up suspiciously fast.
 */
export function fallbackLang(lang: string, err: ListenError | null, seconds: number): string | null {
  const retry = err === "language" || err === "other" || (err === "no-speech" && seconds < 3);
  if (!retry) return null;
  if (lang === "pt-PT") return "pt-BR";
  if (lang.startsWith("en-")) return "en";
  return null;
}

const ERROR_MAP: Record<string, ListenError> = {
  "no-speech": "no-speech", "not-allowed": "not-allowed", "service-not-allowed": "not-allowed",
  "audio-capture": "audio-capture", network: "network", "language-not-supported": "language",
};

/**
 * Speech recognition with exclusive mic access (no parallel getUserMedia).
 * Desktop: continuous with a pause timeout. Mobile: single sentence, which those engines handle reliably.
 * An early "no-speech" inside the start grace window silently restarts listening, so a learner who
 * needs a second or two to begin is not cut off.
 */
export function listen(lang: string, opts: ListenOpts = {}): { promise: Promise<string[]>; stop: () => void } {
  const w = typeof window !== "undefined" ? (window as any) : undefined;
  const SR = w?.SpeechRecognition || w?.webkitSpeechRecognition;
  if (typeof SR !== "function") {
    // In-app browsers (WhatsApp, Facebook) and Firefox have no recognition engine.
    opts.onError?.("unsupported");
    return { promise: Promise.resolve([]), stop: () => {} };
  }
  let rec: any;
  try { rec = new SR(); } catch {
    opts.onError?.("unsupported");
    return { promise: Promise.resolve([]), stop: () => {} };
  }
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  // Newer Chrome can recognise on the device itself; use it offline when the engine offers it.
  if (offline && "processLocally" in rec) { try { rec.processLocally = true; } catch { /* unsupported */ } }
  else if (offline) {
    opts.onError?.("offline");
    return { promise: Promise.resolve([]), stop: () => {} };
  }
  let preempted = () => {};
  const release = acquireMicrophone(() => preempted());
  const mobile = isMobileDevice();
  rec.lang = lang;
  rec.continuous = !mobile;
  rec.interimResults = true;
  rec.maxAlternatives = 5;
  const silenceMs = opts.silenceMs ?? 1800, maxMs = opts.maxMs ?? 15000, graceMs = opts.startGraceMs ?? START_GRACE_MS;
  let t0 = Date.now();
  let finals: string[][] = []; let interim: string[] = [];
  let silence: ReturnType<typeof setTimeout> | undefined;
  let stopped = false; let heardAny = false; let restarts = 0; let netRetries = 0;
  let lastErr: ListenError | null = null;
  const stop = () => { if (stopped) return; stopped = true; clearTimeout(silence); clearTimeout(cap); try { rec.stop(); } catch { /* already stopped */ } };
  const cap = setTimeout(stop, maxMs);
  preempted = () => { stop(); try { rec.abort?.(); } catch { /* already ended */ } };
  const promise = new Promise<string[]>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return; done = true; clearTimeout(silence); clearTimeout(cap); opts.onSpeech?.(false); opts.onReady?.(false);
      release();
      const out = combineAlternatives(interim.length ? [...finals, interim] : finals);
      if (!out.length && lastErr) opts.onError?.(lastErr);
      else if (!out.length && !stopped) opts.onError?.("no-speech");
      resolve(out);
    };
    // The phone's audio hardware takes 300-800 ms to open: only signal "speak now" once it really records.
    rec.onstart = () => { t0 = Date.now(); opts.onReady?.(true); };
    rec.onaudiostart = () => opts.onReady?.(true);
    rec.onspeechstart = () => { heardAny = true; opts.onSpeech?.(true); };
    rec.onsoundstart = () => opts.onSpeech?.(true);
    rec.onspeechend = () => opts.onSpeech?.(false);
    rec.onresult = (e: any) => {
      heardAny = true; lastErr = null;
      finals = []; interim = [];
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i]; const alts = Array.from(r as ArrayLike<{ transcript: string }>).map((x) => x.transcript.trim());
        if (r.isFinal) finals.push(alts); else interim = alts;
      }
      opts.onSpeech?.(true);
      opts.onInterim?.([...finals.map((f) => f[0] ?? ""), interim[0] ?? ""].join(" ").trim());
      if (!mobile) { clearTimeout(silence); silence = setTimeout(stop, silenceMs); }
    };
    rec.onerror = (e: any) => {
      if (e?.error === "aborted") return;
      const mapped = ERROR_MAP[e?.error as string] ?? "other";
      // A restart outside the tap gesture can be refused on iOS: that is still silence, not a blocked mic.
      lastErr = mapped === "not-allowed" && restarts > 0 ? "no-speech" : mapped;
    };
    rec.onend = () => {
      const early = !heardAny && !finals.length && !interim.length && Date.now() - t0 < graceMs;
      if (!stopped && early && restarts < 2 && (lastErr === null || lastErr === "no-speech")) {
        restarts++; lastErr = null; opts.onReady?.(false);
        setTimeout(() => {
          if (stopped) return finish();
          try { rec.start(); } catch { finish(); }
        }, 700);
        return;
      }
      // Mobile voice servers drop single requests on weak data: retry twice while still online.
      if (!stopped && lastErr === "network" && netRetries < 2 && !heardAny && navigator.onLine !== false) {
        netRetries++; lastErr = null;
        setTimeout(() => { if (stopped) return finish(); try { rec.start(); } catch { finish(); } }, 400);
        return;
      }
      finish();
    };
  });
  try { rec.start(); } catch { lastErr = "other"; stop(); release(); rec.onend(); }
  return { promise, stop };
}

export const LISTEN_MESSAGES: Record<ListenError, string> = {
  "no-speech": "Não ouvi nada desta vez. Toca no microfone e fala depois do sinal “A ouvir…”, um pouco mais perto do telemóvel.",
  "not-allowed": "O microfone está bloqueado. Toca no cadeado 🔒 junto ao endereço, ativa o Microfone e tenta de novo.",
  "audio-capture": "Não encontrei o microfone. Fecha outras apps que o estejam a usar (chamadas, gravador) e tenta de novo.",
  network: "A ligação ao serviço de voz falhou (rede fraca). Toca para tentar outra vez, ou grava a tua voz offline para comparar e continuar.",
  offline: "Estás sem internet. Ativei a prática offline: grava a tua voz, compara com a nativa e continua.",
  language: "Este aparelho não reconhece este idioma por voz. Pratica com a gravação offline ou responde pelo teclado.",
  unsupported: "Este navegador não tem reconhecimento de voz (comum dentro do WhatsApp ou Facebook). Abre no Chrome ou Safari — ou pratica já com a gravação offline.",
  other: "Algo correu mal com o microfone. Toca para tentar outra vez ou usa o teclado.",
};

let ctx: AudioContext | null = null;
export type Sfx = "ok" | "wrong" | "close" | "combo" | "win";
const SFX: Record<Sfx, { f: number[]; type: OscillatorType; gap: number }> = {
  ok: { f: [660, 990], type: "triangle", gap: 0.08 },
  wrong: { f: [392, 330], type: "sine", gap: 0.14 },
  close: { f: [523, 587, 523], type: "sine", gap: 0.1 },
  combo: { f: [784, 988, 1175, 1568], type: "triangle", gap: 0.07 },
  win: { f: [523, 659, 784, 1047, 1319], type: "triangle", gap: 0.1 },
};
/** Crisp synthesized game sounds (Web Audio, no files). */
export function sfx(kind: Sfx) {
  try {
    ctx ??= new AudioContext();
    const c = ctx; const { f, type, gap } = SFX[kind];
    f.forEach((freq, i) => {
      const o = c.createOscillator(); const g = c.createGain();
      o.frequency.value = freq; o.type = type;
      const t = c.currentTime + i * gap;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.27);
    });
  } catch { /* ignore */ }
}
export const tone = (ok: boolean) => sfx(ok ? "ok" : "wrong");

/**
 * Mobile Safari/Chrome only allow speech after a user gesture. The first tap anywhere speaks a
 * silent utterance so later automatic lesson audio is allowed to play instead of staying silent.
 */
let primed = false;
let primedByGesture = false;
export const speechPrimed = () => primedByGesture;
/**
 * iOS/Android only allow speech that first started inside a real activation gesture. A touch's
 * pointerdown is not one: prime on click/touchend/keydown, so lessons opened by a tap can talk at once.
 */
export function primeSpeechOnFirstTap() {
  if (primed || typeof window === "undefined" || !window.speechSynthesis) return;
  primed = true;
  const events = ["click", "touchend", "keydown"] as const;
  const unlock = (event: Event) => {
    events.forEach((type) => window.removeEventListener(type, unlock, true));
    primedByGesture = true;
    try {
      const synth = window.speechSynthesis;
      synth.resume();
      // Começar speaks the real tutor instruction in this same gesture. Do not insert a silent
      // utterance that the instruction would immediately have to cancel (Android may drop both).
      if (event.target instanceof Element && event.target.closest('[data-speech-starts="true"]')) return;
      if (synth.speaking || synth.pending) return;
      const u = new SpeechSynthesisUtterance(" "); u.volume = 0; synth.speak(u);
    } catch { /* ignore */ }
  };
  events.forEach((type) => window.addEventListener(type, unlock, true));
}
