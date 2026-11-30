import { WhyBox } from "@/components/WhyBox";
import { PhoneticDiagnosis } from "@/components/PhoneticDiagnosis";
import { useEffect, useRef, useState } from "react";
import { Mic, Volume2, Snail, HelpCircle, Check, X, Keyboard, ArrowRight, Star } from "lucide-react";
import { type Word, ptOf, ptAnswers, enAnswers, helpOptions, shuffle, ALL_WORDS } from "@/lib/content";
import { speak, speakSequence, speechRevision, subscribeSpeech, isSpeechActive, matchKind, recognitionSupported, speechLang, tone, sfx } from "@/lib/speech";
import { useVoiceCapture } from "@/hooks/use-voice-capture";
import { VoiceLive } from "@/components/VoiceLive";
import { VoiceMirror } from "@/components/VoiceMirror";
import { VoiceCapsule } from "@/components/VoiceCapsule";
import { mentorEmotion, reactionLine } from "@/lib/mentor-reactions";
import { OfflinePractice, type PracticeTarget } from "@/components/OfflinePractice";
import { almost, comboMilestone } from "@/lib/warmth";
import { streakFeedback } from "@/lib/celebration";
import { useProgress, addSpoken, recordAnswer, statusOf, isFocused, toggleFocus } from "@/lib/progress";
import { WordVisual } from "@/components/WordVisual";
import { Mentor } from "@/components/Mentor";
import { Button } from "@/components/ui/button";
import { AudioInstruction } from "@/components/AudioInstruction";
import { lessonInstruction, guidanceVoiceOn } from "@/lib/guidance";
import { AUTO_MIC_DELAY, SILENCE_PAUSE, praiseLine, unlockIfActivated, subscribeUnlock, unlockHandsFree, silenceAction, shouldRevealAfterMiss } from "@/lib/handsfree";

export type StepType = "sayEn" | "sayPt" | "listen" | "inverted";
export type Step = { type: StepType; word: Word; key: number };
let k = 0;
let keyboardPreferred = false;
export const step = (type: StepType, word: Word): Step => ({ type, word, key: k++ });

export function lessonSteps(words: Word[], combos: Word[] = []): Step[] {
  const guided = words.flatMap((w) => [step("sayEn", w), step("sayPt", w)]);
  const ex = shuffle(words.flatMap((w) => [step("listen", w), step("inverted", w)]));
  // Connected phrases come last, once every piece has been taught, so the learner joins them into real sentences.
  const joined = combos.flatMap((w) => [step("inverted", w), step("listen", w)]);
  return [...guided, ...ex, ...joined];
}
export const drillSteps = (words: Word[]) => shuffle(words.flatMap((w) => [step("listen", w), step("inverted", w)]));

// The taught word is the protagonist: it fills whatever its own card can give it (cqh),
// capped by length so long phrases still fit. Cards carry the size-container class.
const HERO = {
  xl: "text-[clamp(1.15rem,calc(100cqh_-_4.9rem),6rem)]",
  lg: "text-[clamp(1.15rem,calc(100cqh_-_4.9rem),4.5rem)]",
  md: "text-[clamp(1.15rem,calc(100cqh_-_4.9rem),3rem)]",
  sm: "text-[clamp(1.15rem,calc(100cqh_-_4.9rem),2.2rem)]",
};
const heroSize = (text: string) => text.length > 24
  ? HERO.sm
  : text.length > 12
    ? HERO.md
    : text.length > 6
      ? HERO.lg
      : HERO.xl;

function LanguageCue({ lang, compact = false }: { lang: string; compact?: boolean }) {
  const english = lang.toLowerCase().startsWith("en");
  const flag = english ? "🇺🇸" : lang === "pt-BR" ? "🇧🇷" : "🇲🇿";
  return (
    <div role="status" className={compact ? "flex items-center gap-1.5 rounded-xl border border-accent bg-accent px-2.5 py-1.5 text-accent-foreground" : "flex items-center gap-2 rounded-2xl border-2 border-accent bg-accent px-5 py-2.5 text-accent-foreground shadow-[var(--shadow-pop)]"}>
      <span className={compact ? "text-base" : "text-2xl"} aria-hidden="true">{flag}</span>
      <span className={compact ? "font-display text-sm font-extrabold uppercase tracking-wide" : "font-display text-xl font-extrabold uppercase tracking-wide"}>{english ? "Fale em Inglês" : "Fale em Português"}</span>
      <Mic className={compact ? "h-4 w-4" : "h-5 w-5"} aria-hidden="true" />
    </div>
  );
}

/** practice: what to say, so the offline recorder can take over when recognition can't run here. */
export function MicButton({ lang, onResult, disabled, answer, practice, autoStart = 0, onListening, onSilence, compact = false }: { autoStart?: number; onListening?: (value: boolean) => void; onSilence?: (error: string) => void; lang: string; onResult: (alts: string[]) => void; disabled?: boolean; answer?: string | undefined; practice?: PracticeTarget | undefined; compact?: boolean }) {
  const voice = useVoiceCapture();
  const on = voice.on;
  const [typed, setTyped] = useState("");
  const [kb, setKb] = useState(false);
  const [supported, setSupported] = useState(false);
  const [ready, setReady] = useState(false);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    setSupported(recognitionSupported());
    setKb(keyboardPreferred);
    setOffline(navigator.onLine === false);
    setReady(true);
    const sync = () => setOffline(navigator.onLine === false);
    window.addEventListener("online", sync); window.addEventListener("offline", sync);
    return () => { window.removeEventListener("online", sync); window.removeEventListener("offline", sync); };
  }, []);
  const resultRef = useRef(onResult);
  resultRef.current = onResult;
  const captureRef = useRef(voice.capture);
  captureRef.current = voice.capture;
  const outcomeRef = useRef(voice.lastOutcome);
  outcomeRef.current = voice.lastOutcome;
  const silenceRef = useRef(onSilence);
  silenceRef.current = onSilence;
  const startedRequest = useRef(0);
  useEffect(() => { onListening?.(on && voice.ready); }, [on, voice.ready, onListening]);
  useEffect(() => { const unsubscribe = subscribeSpeech(() => { if (isSpeechActive()) voice.abort(); }); return () => { unsubscribe(); onListening?.(false); }; }, []);
  useEffect(() => {
    if (!autoStart || startedRequest.current === autoStart || !ready || kb || disabled || offline || !supported) return;
    startedRequest.current = autoStart;
    let active = true;
    const delay = setTimeout(async () => {
      const result = await captureRef.current(lang);
      if (!active) return;
      if (result.length) resultRef.current(result);
      else { const why = outcomeRef.current(); if (why && why !== "aborted") silenceRef.current?.(why); }
    }, AUTO_MIC_DELAY);
    return () => { active = false; clearTimeout(delay); voice.abort(); };
  }, [autoStart, ready, kb, disabled, offline, supported, lang]);
  if (!ready)
    return <div className="flex flex-col items-center gap-3"><LanguageCue lang={lang} compact={compact} /><p className="rounded-2xl bg-muted px-5 py-3 text-sm font-semibold text-muted-foreground">A preparar o microfone…</p></div>;
  if (practice && !kb && !disabled && (!supported || offline))
    return (
      <div className="flex w-full max-w-sm flex-col items-center gap-3">
        <LanguageCue lang={lang} compact={compact} />
        <p className="text-center text-sm font-semibold text-muted-foreground">{offline ? "📴 Sem internet — a prática de voz continua offline." : "Este navegador não reconhece voz — pratica com a gravação."}</p>
        <OfflinePractice {...practice} />
        <button onClick={() => { keyboardPreferred = true; setKb(true); }} className="flex items-center gap-1 text-xs text-muted-foreground underline"><Keyboard className="h-3 w-3" />Usar teclado</button>
      </div>
    );
  if (!supported || kb)
    return (
      <div className="flex w-full flex-col items-center gap-3">
        <LanguageCue lang={lang} compact={compact} />
        <form className="flex w-full max-w-sm gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { onResult([typed.trim()]); setTyped(""); } }}>
          <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Escreve o que dirias…" aria-label="Resposta escrita"
            className="min-w-0 flex-1 rounded-2xl border-2 border-border bg-card px-4 py-3 text-lg outline-none focus:border-primary" />
          <button disabled={disabled} className="rounded-2xl bg-primary px-5 font-bold text-primary-foreground disabled:opacity-40">OK</button>
        </form>
      </div>
    );
  return (
    <div className={compact ? "flex flex-col items-center gap-1.5" : "flex flex-col items-center gap-3"}>
      <LanguageCue lang={lang} compact={compact} />
      <button
        disabled={disabled}
        onClick={async () => {
          if (on) return voice.stop();
          const r = await voice.capture(lang);
          if (r.length) onResult(r);
        }}
        className={`grid ${compact ? "h-16 w-16" : "h-24 w-24"} place-items-center rounded-full text-primary-foreground shadow-[var(--shadow-pop)] transition active:scale-95 disabled:opacity-40 ${on ? "animate-pulse bg-accent" : "bg-primary"}`}
        aria-label="Falar"
      >
        <Mic className={compact ? "h-7 w-7" : "h-11 w-11"} />
      </button>
      <span role="status" className={compact ? "text-[11px] font-semibold text-muted-foreground" : "text-sm font-semibold text-muted-foreground"}>{on ? (voice.ready ? "🟢 Pode falar agora" : "🎙️ A abrir o microfone…") : "Toca no microfone e fala"}</span>
      <VoiceLive compact={compact} on={on} ready={voice.ready} speaking={voice.speaking} interim={voice.interim} message={voice.message} error={voice.error} answer={answer} practice={practice} onKeyboard={() => { keyboardPreferred = true; setKb(true); }} />
      <button onClick={() => { keyboardPreferred = true; setKb(true); }} className={`flex items-center gap-1 ${compact ? "text-[10px]" : "text-xs"} text-muted-foreground underline`}><Keyboard className="h-3 w-3" />Usar teclado</button>
    </div>
  );
}

function AudioBtns({ text, lang, compact = false }: { text: string; lang: string; compact?: boolean }) {
  return (
    <div className={compact ? "flex justify-center gap-2" : "flex justify-center gap-3"}>
      <Button variant="secondary" onClick={() => speak(text, { lang })} className={compact ? "h-9 rounded-full px-3.5 text-[13px] font-semibold" : "rounded-2xl font-semibold"}><Volume2 className={compact ? "h-4 w-4" : "h-5 w-5"} />Ouvir</Button>
      <Button variant="secondary" onClick={() => speak(text, { slow: true, lang })} className={compact ? "h-9 rounded-full px-3.5 text-[13px] font-semibold" : "rounded-2xl font-semibold"}><Snail className={compact ? "h-4 w-4" : "h-5 w-5"} />Lento</Button>
    </div>
  );
}

export type SessionResult = { wrongIds: string[]; struggledIds: string[]; correct: number; total: number };

export function Session({ initial, allowHelp = true, requeue = true, timer, supportive = false, handsFree = true, compact = false, onFinish }: {
  initial: Step[]; handsFree?: boolean; allowHelp?: boolean; supportive?: boolean; requeue?: boolean; timer?: number; compact?: boolean; onFinish: (r: SessionResult) => void;
}) {
  const p = useProgress();
  const loc = p.locale;
  const [queue, setQueue] = useState(initial);
  const [i, setI] = useState(0);
  const [fb, setFb] = useState<null | { ok: boolean; heard?: string | undefined; final?: boolean }>(null);
  const [help, setHelp] = useState<string[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const [correct, setCorrect] = useState(0);
  const [left, setLeft] = useState(timer ?? 0);
  const [miss, setMiss] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ options: string[]; heard: string } | null>(null);
  const [combo, setCombo] = useState(0);
  const [capsuleOpen, setCapsuleOpen] = useState(false);
  const redThisSession = useRef(new Set<string>());
  const struggled = useRef(new Set<string>());
  const tried = useRef(new Set<number>());
  const [automatic, setAutomatic] = useState(handsFree);
  const [autoRequest, setAutoRequest] = useState(0);
  const [autoStep, setAutoStep] = useState<number | null>(null);
  const [listening, setListening] = useState(false);
  const [audioProblem, setAudioProblem] = useState(false);
  const [retry, setRetry] = useState(0);
  const [started, setStarted] = useState(false);
  const silences = useRef(0);
  const autoMisses = useRef(0);
  useEffect(() => {
    setStarted(unlockIfActivated());
    return subscribeUnlock(() => setStarted(true));
  }, []);
  const gated = handsFree && automatic && !started;
  const s = queue[i];
  const nextRef = useRef<() => void>(() => {});
  const autoEnd = () => { setAudioProblem(false); if (automatic && s) { setAutoStep(s.key); setAutoRequest((value) => value + 1); } };
  // Failed speech never opens the mic into silence: show the audio button and wait for the learner.
  // A cold speech engine often drops the first try: retry once by itself before asking for a tap.
  const audioRetried = useRef<number | null>(null);
  const audioRetryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => { clearTimeout(audioRetryTimer.current); }, [s?.key, gated]);
  const instructionRef = useRef<() => void>(() => {});
  const audioFailed = () => {
    setListening(false); setAutoStep(null);
    if (s && audioRetried.current !== s.key) {
      audioRetried.current = s.key;
      const revision = speechRevision();
      clearTimeout(audioRetryTimer.current);
      audioRetryTimer.current = setTimeout(() => { if (speechRevision() === revision) instructionRef.current(); }, 300);
      return;
    }
    setAudioProblem(true);
  };
  const instruction = () => {
    if (!s) return;
    setAudioProblem(false);
    setAutoStep(null);
    const parts = guidanceVoiceOn(p) ? lessonInstruction(s.type, s.word, loc, automatic) : [{ text: s.type === "sayPt" ? ptOf(s.word, loc) : s.type === "inverted" ? ptOf(s.word, loc) : s.word.en, lang: speechLang(s.type === "sayPt" || s.type === "inverted" ? "pt" : "en", loc) }];
    return speakSequence(parts, { onEnd: autoEnd, onError: audioFailed });
  };
  instructionRef.current = instruction;

  const startedByTap = useRef<number | null>(null);
  useEffect(() => {
    setHelp(null); setPicked(null); setLeft(timer ?? 0); setMiss(null); setConfirm(null); setCapsuleOpen(false);
    silences.current = 0; autoMisses.current = 0;
    if (!s || gated) return;
    // The Começar tap already started this step's speech inside the gesture; do not cancel it.
    if (startedByTap.current === s.key) { startedByTap.current = null; return; }
    let stop: (() => void) | undefined;
    const revision = speechRevision();
    const audio = setTimeout(() => {
      if (speechRevision() !== revision) return;
      if (handsFree) stop = instruction();
      else if (guidanceVoiceOn(p)) stop = speakSequence(lessonInstruction(s.type, s.word, loc));
      else if (s.type === "sayPt") speak(ptOf(s.word, loc), { lang: speechLang("pt", loc) });
      else if (s.type !== "inverted") speak(s.word.en);
    }, 0);
    return () => { clearTimeout(audio); stop?.(); };
  }, [i, s?.key, loc, p.guidanceVoice, automatic, retry, gated]);

  useEffect(() => {
    if (!s || (!fb && miss === null)) return;
    if (fb?.ok && !capsuleOpen) {
      // Correct: brief spoken confirmation, then advance by itself (at least ~1.2 s on screen).
      const started = Date.now();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const go = () => { timer = setTimeout(() => nextRef.current(), Math.max(0, 1200 - (Date.now() - started))); };
      const stop = speakSequence([{ text: praiseLine(s.type), lang: speechLang("pt", loc) }], { onEnd: go, onError: go });
      return () => { clearTimeout(timer); stop?.(); };
    }
    if (automatic) {
      if (capsuleOpen) return;
      const go = () => nextRef.current();

      if (fb?.final) {
        // Out of automatic tries: say the answer and keep the flow moving.
        return speakSequence([{ text: "A resposta certa é:", lang: speechLang("pt", loc) }, { text: target, lang: speechLang(wantsPt ? "pt" : "en", loc) }]);
      }
      const retryParts = s.type === "sayEn"
        ? [{ text: "Quase! Ouve outra vez com calma:", lang: speechLang("pt", loc) }, { text: s.word.en, lang: "en-US" }, { text: "Agora repete em inglês:", lang: speechLang("pt", loc) }, { text: s.word.en, lang: "en-US" }]
        : s.type === "sayPt"
          ? [{ text: "Quase! Ouve outra vez:", lang: speechLang("pt", loc) }, { text: s.word.en, lang: "en-US" }, { text: "Em português significa:", lang: speechLang("pt", loc) }, { text: ptOf(s.word, loc), lang: speechLang("pt", loc) }, { text: "Diz em português:", lang: speechLang("pt", loc) }, { text: ptOf(s.word, loc), lang: speechLang("pt", loc) }]
          : [{ text: "Houve uma pequena dificuldade aqui… vamos tentar de novo!", lang: speechLang("pt", loc) }, ...lessonInstruction(s.type, s.word, loc, true)];
      return speakSequence(guidanceVoiceOn(p) ? retryParts : [{ text: s.type === "sayEn" || s.type === "inverted" ? s.word.en : ptOf(s.word, loc), lang: speechLang(s.type === "sayEn" || s.type === "inverted" ? "en" : "pt", loc) }], { onEnd: () => { setFb(null); setMiss(null); setAutoStep(s.key); setAutoRequest((value) => value + 1); }, onError: audioFailed });
    }
    if (!guidanceVoiceOn(p)) return;
    const affection = reactionLine(mentorEmotion(fb?.ok ?? (miss !== null ? false : null), !tried.current.has(s.key), combo), s.key);
    if (fb?.ok) return;
    const text = `${affection} ${fb ? "Vê a correção e tenta de novo." : "Toca no microfone quando estiveres pronto."}`;
    const stop = speakSequence([{ text, lang: speechLang("pt", loc) }]);
    return stop;
  }, [fb, miss, s?.key, loc, p.guidanceVoice, automatic, capsuleOpen]);

  useEffect(() => {
    if (!timer || fb || !s) return;
    if (left <= 0) { answer(false, miss ?? undefined); return; }
    const t = setTimeout(() => setLeft((x) => x - 1), 1000);
    return () => clearTimeout(t);
  }, [left, fb, timer, s?.key]);

  if (!s) return null;
  const pt = ptOf(s.word, loc);
  const wantsPt = s.type === "sayPt" || s.type === "listen";
  const accepted = wantsPt ? ptAnswers(s.word) : enAnswers(s.word);

  function answer(ok: boolean, heard?: string) {
    if (!s || fb) return;
    const helped = !!help;
    const teaching = s.type === "sayEn" || s.type === "sayPt";
    const nextCombo = ok ? combo + 1 : 0;
    setCombo(nextCombo);
    if (ok) streakFeedback(nextCombo, comboMilestone(nextCombo)); else tone(ok);
    if (!ok) struggled.current.add(s.word.id);
    if (!ok) tried.current.add(s.key);
    // Teaching mistakes are practice, not failures: stay put without adding a red mark.
    if ((ok || !teaching) && !s.word.combo) recordAnswer(s.word.id, ok, helped || teaching);
    setFb(ok ? { ok, heard } : { ok, heard, final: true });
    if (ok) setCorrect((c) => c + 1);
    else if (!teaching) setWrong((w) => (w.includes(s.word.id) ? w : [...w, s.word.id]));
    if (teaching || !requeue) return;
    setQueue((q) => {
      const n = [...q];
      if (!ok) {
        redThisSession.current.add(s.word.id);
        n.splice(Math.min(i + 3, n.length), 0, step(s.type, s.word));
      } else if (redThisSession.current.has(s.word.id)) {
        redThisSession.current.delete(s.word.id);
        const mastered = shuffle(ALL_WORDS.filter((w) => w.id !== s.word.id && statusOf(p, w.id) === "green")).slice(0, 2);
        const mix = shuffle([...mastered.map((w) => step(Math.random() > 0.5 ? "listen" : "inverted", w)),
          step(s.type === "listen" ? "inverted" : "listen", s.word)]);
        n.splice(Math.min(i + 2, n.length), 0, ...mix);
      }
      return n;
    });
  }

  const target = wantsPt ? pt : s.word.en;
  const isTeaching = s.type === "sayEn" || s.type === "sayPt";

  /** Exercises give two tries: the first miss shows what was heard but hides the answer. */
  function attempt(ok: boolean, heard?: string) {
    if (!s || fb) return;
    setConfirm(null);
    if (automatic && !ok) {
      autoMisses.current++;
      if (shouldRevealAfterMiss(autoMisses.current, isTeaching)) return answer(false, heard);
      struggled.current.add(s.word.id); tried.current.add(s.key); setCombo(0); setFb({ ok: false, heard }); return;
    }
    if (ok || isTeaching || miss !== null) return answer(ok, heard);
    sfx("close"); setCombo(0);
    struggled.current.add(s.word.id);
    if (s) tried.current.add(s.key);
    setMiss(heard ?? "");
    // Supportive mode: replay slowly and open the support options for the second try.
    if (supportive) { const word = s.word; setTimeout(() => speak(word.en, { slow: true }), 300); if (allowHelp) openHelp(); }
  }

  function openHelp() {
    if (!s) return;
    struggled.current.add(s.word.id);
    const word = s.word;
    setHelp(wantsPt ? helpOptions(word, loc) : shuffle([word.en, ...shuffle(ALL_WORDS.filter((w) => w.id !== word.id)).slice(0, 3).map((w) => w.en)]));
  }

  function onHeard(alts: string[]) {
    const kind = alts.length ? matchKind(alts, accepted) : "wrong";
    if (kind === "close") {
      // A recognisable attempt counts as correct; show what was heard as encouragement.
      return attempt(true, alts[0]);
    }
    attempt(kind === "exact", alts[0]);
  }

  /** Automatic turn heard nothing: say so, then listen again or move on — never drop to manual. */
  function onSilence(error: string) {
    if (!s || !automatic || fb) return;
    silences.current++;
    const action = silenceAction(silences.current, isTeaching, error);
    if (action === "manual") { setAudioProblem(true); return; }
    const pt = speechLang("pt", loc);
    const key = s.key;
    // Wait calmly before reopening the mic so silence never makes it flicker open and closed.
    const relisten = () => { setTimeout(() => { setAutoStep(key); setAutoRequest((value) => value + 1); }, SILENCE_PAUSE); };
    if (action === "advance") { silences.current = 0; return answer(false); }
    const say = action === "reteach"
      ? [{ text: "Sem pressa. Vamos ouvir outra vez com calma.", lang: pt }, { text: s.type === "sayPt" ? ptOf(s.word, loc) : s.word.en, lang: speechLang(s.type === "sayPt" ? "pt" : "en", loc) }, { text: "Quando quiseres, é a tua vez.", lang: pt }]
      : [{ text: silences.current === 1 ? "Estou a ouvir, com calma. Quando estiveres pronto, fala." : "Tudo bem, sem pressa. Fala um pouco mais alto quando quiseres.", lang: pt }];
    if (action === "reteach") silences.current = 0;
    speakSequence(say, { onEnd: relisten, onError: relisten });
  }

  function next() {
    if (!s) return;
    const teaching = s.type === "sayEn" || s.type === "sayPt";
    setFb(null);
    setAutoStep(null);
    if (fb && !fb.ok && !fb.final && (teaching || automatic)) { setRetry((value) => value + 1); return; }
    if (fb && !fb.ok) { setRetry((value) => value + 1); return; }
    if (i + 1 >= queue.length) onFinish({ wrongIds: wrong, struggledIds: [...struggled.current], correct, total: queue.length });
    else setI(i + 1);
  }

  nextRef.current = next;

  const prompt = {
    sayEn: "Ouve e repete em inglês",
    sayPt: "Significado em português",
    listen: "Ouve e diz em português",
    inverted: "Como se diz em inglês?",
  }[s.type];

  if (gated) return (
    <div className={compact ? "flex min-h-0 flex-1 flex-col items-center justify-center gap-3 py-2 text-center" : "flex flex-1 flex-col items-center justify-center gap-6 py-10 text-center"} data-hands-free-gate="true" data-compact={compact}>
      <Mentor crop="full" emotion="ready" reactionSeed={s.key} />
      <div>
        <h2 className={compact ? "font-display text-2xl font-bold" : "font-display text-3xl font-bold"}>Treino mãos-livres</h2>
        <p className={compact ? "mt-1 text-sm text-muted-foreground" : "mt-2 text-muted-foreground"}>Eu falo, tu respondes em voz alta. Eu ouço, corrijo e avanço sozinho — sem tocar em nada.</p>
      </div>
      <Button size="lg" data-speech-starts="true" className={compact ? "h-auto w-full max-w-sm rounded-xl py-3 font-display text-lg font-bold" : "h-auto w-full max-w-sm rounded-2xl py-5 font-display text-xl font-bold"} onClick={() => { unlockHandsFree(false); if (s) { startedByTap.current = s.key; instruction(); } setStarted(true); }}>
        <Mic className="h-6 w-6" />Começar
      </Button>
      <p className="text-xs text-muted-foreground">Se o navegador pedir, permite o microfone.</p>
    </div>
  );

  return (
    <div className={compact ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "flex flex-1 flex-col"} data-hands-free={handsFree} data-word-id={s.word.id} data-step-type={s.type} data-compact={compact}>
      <div className={compact ? "mb-2 flex h-6 shrink-0 items-center gap-2" : "mb-5 flex items-center gap-3"}>
        <div className={compact ? "h-2 flex-1 overflow-hidden rounded-full bg-muted" : "h-3 flex-1 overflow-hidden rounded-full bg-muted"}>
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(i / queue.length) * 100}%` }} />
        </div>
        <button type="button" onClick={() => toggleFocus(s.word.id)} aria-pressed={isFocused(p, s.word.id)}
          aria-label={isFocused(p, s.word.id) ? `Desmarcar ${s.word.en} como difícil` : `Marcar ${s.word.en} como difícil`}
          className={`grid h-8 w-8 place-items-center rounded-full transition ${isFocused(p, s.word.id) ? "bg-accent/20 text-accent" : "text-muted-foreground/60 hover:text-muted-foreground"}`}>
          <Star className="h-4 w-4" fill={isFocused(p, s.word.id) ? "currentColor" : "none"} />
        </button>
        {combo >= 3 && <span key={combo} aria-label={`Combo ${combo}`} className="animate-flame-pop rounded-full bg-linear-to-r from-accent to-destructive px-2.5 py-1 font-display text-sm font-extrabold text-accent-foreground shadow-[var(--shadow-pop)]">{combo >= 6 ? "🔥🔥🔥" : combo >= 4 ? "🔥🔥" : "🔥"} {combo}x</span>}
        {timer ? <span className={`w-10 text-right font-display text-lg font-bold ${left <= 3 ? "text-destructive" : ""}`}>{left}s</span> : null}
      </div>

      {!fb && s.type !== "sayEn" && <AudioInstruction compact={compact} auto={false} text={lessonInstruction(s.type, s.word, loc, automatic).map((part) => part.text).join(" ")} onPlay={() => handsFree ? instruction() : speakSequence(lessonInstruction(s.type, s.word, loc))} />}
      <p className={compact ? "shrink-0 text-center text-[11px] font-bold uppercase tracking-wide text-muted-foreground" : "text-center text-sm font-bold uppercase tracking-wider text-muted-foreground"}>{prompt}</p>
      <div className={compact ? "flex min-h-0 flex-1 flex-col items-center justify-center gap-2 text-center" : "flex min-h-0 flex-1 flex-col items-center justify-center gap-4 text-center"}>
        {s.type === "sayEn" && (
          <>
            {s.word.image || s.word.emoji ? <WordVisual word={s.word} size="small" /> : null}
            <div className="flex min-h-0 w-full flex-1 flex-col gap-2">
              <div className="size-container flex min-h-[7.5rem] flex-1 flex-col items-center justify-center gap-2 overflow-hidden rounded-3xl border-2 border-primary/30 bg-card px-4 py-3 text-center shadow-[var(--shadow-pop)]">
                <span className="text-[11px] font-extrabold uppercase tracking-wide text-primary/70">Inglês</span>
                <h2 className={`break-words font-display font-extrabold leading-[0.95] tracking-tight text-primary ${heroSize(s.word.en)}`}>{s.word.en}</h2>
                <AudioBtns text={s.word.en} lang="en-US" compact={compact} />
              </div>
              <div className="size-container flex min-h-[7.5rem] flex-1 flex-col items-center justify-center gap-2 overflow-hidden rounded-3xl border-2 border-secondary bg-secondary px-4 py-3 text-center shadow-[var(--shadow-pop)]">
                <span className="text-[11px] font-extrabold uppercase tracking-wide text-secondary-foreground/70">Português</span>
                <h2 className={`break-words font-display font-extrabold leading-[0.95] tracking-tight text-secondary-foreground ${heroSize(pt)}`}>{pt}</h2>
                <AudioBtns text={pt} lang={speechLang("pt", loc)} compact={compact} />
              </div>
            </div>
            {s.word.note && <p className={compact ? "w-full rounded-xl bg-muted px-3 py-2 text-center text-xs leading-snug text-foreground" : "w-full rounded-2xl bg-muted px-4 py-3 text-center text-base text-foreground"}>💡 <span className="font-extrabold">Dica de ouro:</span> {s.word.note}</p>}
          </>
        )}

        {s.type === "sayPt" && (
          <div className="flex min-h-0 w-full flex-1 flex-col gap-2">
            <div className={compact ? "w-full shrink-0 rounded-xl border border-border bg-card px-3 py-2 text-center" : "w-full shrink-0 rounded-2xl border border-border bg-card px-5 py-3 text-center"}>
              <p className={compact ? "text-[10px] font-extrabold uppercase tracking-wide text-muted-foreground" : "text-xs font-extrabold uppercase tracking-widest text-muted-foreground"}>Em inglês</p>
              <p className={compact ? "mt-0.5 font-display text-lg font-bold" : "mt-0.5 font-display text-xl font-bold"}>{s.word.en}</p>
            </div>
            <div className={`size-container flex min-h-[7.5rem] w-full flex-1 flex-col items-center justify-center overflow-hidden text-center ${compact ? "rounded-2xl border border-primary/25 bg-card px-3 py-3 shadow-sm" : "rounded-3xl border-2 border-primary/25 bg-card px-5 py-4 shadow-[var(--shadow-pop)]"}`}>
              <div className={compact ? "mb-1 flex items-center justify-center gap-2 text-[10px] font-extrabold uppercase tracking-wide text-primary" : "mb-2 flex items-center justify-center gap-3 text-xs font-extrabold uppercase tracking-widest text-primary"}>
                <span>Em português</span><span className={compact ? "rounded-full bg-secondary px-2 py-0.5 text-secondary-foreground" : "rounded-full bg-secondary px-2.5 py-1 text-secondary-foreground"}>2 de 2</span>
              </div>
              <p className={compact ? "text-xs font-semibold text-muted-foreground" : "font-semibold text-muted-foreground"}>Agora diz o significado:</p>
              <h2 className={`mt-1 break-words font-display font-extrabold leading-[0.95] tracking-tight text-primary ${heroSize(pt)}`}>{pt}</h2>
            </div>
            <div className="shrink-0"><AudioBtns text={pt} lang={speechLang("pt", loc)} compact={compact} /></div>
          </div>
        )}

        {s.type === "listen" && (
          <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-2">
            <button onClick={() => speak(s.word.en)} className={compact ? "grid h-16 w-16 place-items-center rounded-2xl border border-primary/20 bg-card shadow-sm" : "grid h-28 w-28 place-items-center rounded-3xl border-2 border-primary/20 bg-card shadow-[var(--shadow-pop)]"} aria-label="Ouvir expressão em inglês"><Volume2 className={compact ? "h-8 w-8 text-primary" : "h-12 w-12 text-primary"} /></button>
            <button onClick={() => speak(s.word.en, { slow: true })} className="flex items-center gap-1 text-sm text-muted-foreground"><Snail className="h-4 w-4" />Mais lento</button>
          </div>
        )}

        {s.type === "inverted" && (
          <div className={`size-container flex min-h-[7.5rem] w-full flex-1 flex-col items-center justify-center overflow-hidden text-center ${compact ? "rounded-2xl border border-primary/25 bg-card px-3 py-3 shadow-sm" : "rounded-3xl border-2 border-primary/25 bg-card px-5 py-4 shadow-[var(--shadow-pop)]"}`}>
            <p className={compact ? "text-[10px] font-extrabold uppercase tracking-wide text-primary" : "text-xs font-extrabold uppercase tracking-widest text-primary"}>Em português</p>
            <h2 className={`mt-1 break-words font-display font-extrabold leading-[0.95] tracking-tight ${heroSize(pt)}`}>{pt}</h2>
          </div>
        )}
      </div>

      {help && !fb && (
        <div className="mb-4 grid grid-cols-2 gap-2">
          {help.map((o) => {
            const right = o === (wantsPt ? pt : s.word.en);
            return (
              <button key={o} onClick={() => setPicked(o)}
                className={`rounded-2xl border-2 p-3 font-semibold transition ${picked === o ? (right ? "border-success bg-success/10" : "border-destructive bg-destructive/10 animate-[shake_.3s]") : "border-border bg-card"}`}>
                {o}
              </button>
            );
          })}
          {picked && picked === (wantsPt ? pt : s.word.en) && (
            <>
              <p className="col-span-2 text-center text-sm font-semibold text-success">Isso! Agora diz no microfone para confirmar 🎙️</p>
              <div className="col-span-2"><WhyBox en={s.word.en} /></div>
            </>
          )}
        </div>
      )}

      <div className={compact ? "flex shrink-0 flex-col items-center gap-1 pb-0" : `${handsFree ? "mt-4" : "mt-2"} flex flex-col items-center gap-4 pb-4`}>
        {handsFree && <div className={compact ? "flex w-full flex-wrap items-center justify-between gap-1 border-t border-border pt-1.5" : "flex w-full flex-wrap items-center justify-between gap-2 border-t border-border pt-3"}>
          <Button variant="ghost" size="sm" aria-pressed={automatic} className={compact ? "h-7 px-2 text-[11px]" : undefined} onClick={() => { setAutomatic(!automatic); setListening(false); }}><Mic className="h-4 w-4" />{automatic ? "Mãos-livres ligado" : "Ativar mãos-livres"}</Button>
          {audioProblem && <Button variant="secondary" size="sm" onClick={() => { unlockHandsFree(false); instruction(); }}><Volume2 className="h-4 w-4" />Ativar áudio e tentar</Button>}
          {audioProblem && <p role="alert" className={compact ? "w-full text-[11px] leading-tight text-muted-foreground" : "w-full text-sm text-muted-foreground"}>O áudio ou o microfone não arrancou. Toca para tentar de novo ou permite o microfone no navegador.</p>}
        </div>}
        <div className={handsFree ? "lesson-voice-stage" : "w-full"} data-compact={compact}>
        <Mentor crop={handsFree ? "full" : "avatar"} interactive={handsFree} listening={listening} emotion={mentorEmotion(fb?.ok ?? (miss !== null ? false : null), !tried.current.has(s.key) && !help, combo)} reactionSeed={s.key} />
        {confirm && !fb ? (
          <div className="w-full rounded-3xl border-2 border-primary/30 bg-card p-5">
            <p className="text-center font-display text-xl font-bold">Você tentava dizer qual destas?</p>
            <p className="mt-1 text-center text-sm text-muted-foreground">Ouvi: “{confirm.heard}”</p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {confirm.options.map((o) => (
                <button key={o} onClick={() => attempt(o === target, confirm.heard)} className="rounded-2xl border-2 border-border bg-secondary p-3 font-semibold text-secondary-foreground">{o}</button>
              ))}
            </div>
          </div>
        ) : fb ? (
          <div className={`w-full ${compact ? "rounded-2xl border p-2" : "rounded-3xl border-2 p-5"} ${fb.ok ? "border-success/30 bg-success/15" : "border-accent/30 bg-accent/15"}`}>
            <div className={compact ? "flex items-center gap-2" : "flex items-center gap-3"}>
              <span className={`grid ${compact ? "h-8 w-8" : "h-11 w-11"} shrink-0 place-items-center rounded-full ${fb.ok ? "bg-success text-primary-foreground" : "bg-accent text-accent-foreground"}`}>
                {fb.ok ? <Check className={compact ? "h-5 w-5" : "h-6 w-6"} /> : <X className={compact ? "h-5 w-5" : "h-6 w-6"} />}
              </span>
              <div className="text-left">
                <p className={compact ? "font-display text-lg font-bold" : "font-display text-2xl font-bold"}>{fb.ok ? "Muito bem!" : isTeaching ? "Quase lá!" : "Agora já sabes! 💜"}</p>
                 <p className={compact ? "text-[11px] text-muted-foreground" : "text-sm text-muted-foreground"}>{fb.ok ? "Resposta confirmada" : (s.type === "sayEn" || s.type === "sayPt") ? almost(i) : "Errar faz parte. Esta volta já já para treinares."}</p>
              </div>
            </div>
            {fb.heard && (
              <div className={compact ? "mt-1 rounded-xl bg-card/80 px-3 py-1.5 text-left" : "mt-4 rounded-2xl bg-card/80 px-4 py-3 text-left"}>
                <p className={compact ? "text-[10px] font-bold uppercase tracking-wide text-muted-foreground" : "text-xs font-bold uppercase tracking-wider text-muted-foreground"}>Você disse:</p>
                <p className={compact ? "mt-0.5 font-display text-base font-bold" : "mt-0.5 font-display text-xl font-bold"}>“{fb.heard}”</p>
              </div>
            )}
            {compact && (fb.heard || !fb.ok) && <details className="mt-1 text-left text-xs"><summary className="cursor-pointer font-semibold text-primary">Ver comparação e explicação</summary><div className="mt-2 max-h-32 space-y-2 overflow-y-auto">{fb.heard && !wantsPt && <VoiceMirror text={s.word.en} />}{!fb.ok && fb.heard && <PhoneticDiagnosis target={target} heard={fb.heard} english={!wantsPt} />}{!fb.ok && <WhyBox en={s.word.en} heard={wantsPt ? undefined : fb.heard} />}</div></details>}
            {!compact && fb.heard && !wantsPt && <VoiceMirror text={s.word.en} />}
            {!wantsPt && !timer && <details className={compact ? "mt-1 text-xs" : "mt-3"} onToggle={(event) => setCapsuleOpen(event.currentTarget.open)}><summary className="cursor-pointer font-semibold text-primary">{compact ? "🎙️ Guardar a minha voz" : "🎙️ Guardar a minha voz · antes e depois"}</summary>{capsuleOpen && <VoiceCapsule key={s.word.id} text={s.word.en} />}</details>}
            {!compact && !fb.ok && fb.heard && <PhoneticDiagnosis target={target} heard={fb.heard} english={!wantsPt} />}
            {!compact && !fb.ok && <WhyBox en={s.word.en} heard={wantsPt ? undefined : fb.heard} />}
            {!fb.ok && (isTeaching ? <p className={compact ? "mt-2 text-left text-xs" : "mt-3 text-left text-sm"}>Resposta: <b>{target}</b></p> : (
              <div className={compact ? "mt-2 rounded-xl border border-success/40 bg-success/10 px-3 py-2 text-left" : "mt-3 rounded-2xl border-2 border-success/40 bg-success/10 px-4 py-3 text-left"}>
                <p className={compact ? "text-[10px] font-bold uppercase tracking-wide text-success" : "text-xs font-bold uppercase tracking-wider text-success"}>Resposta correta</p>
                <p className={compact ? "font-display text-lg font-bold" : "font-display text-2xl font-bold"}>{target}</p>
              </div>
            ))}
            {!fb.ok && <Button onClick={next} className={compact ? "mt-1.5 h-9 w-full whitespace-normal py-2 text-xs font-bold" : "mt-4 h-auto w-full whitespace-normal py-3 font-bold"}>
              Tentar de novo<ArrowRight className="h-5 w-5" />
            </Button>}
          </div>
        ) : (
          <>
            {miss !== null && (
              <div className="w-full rounded-3xl border-2 border-accent/30 bg-accent/15 p-4 text-left">
                <p className="font-display text-xl font-bold">{almost(i)}</p>
                {miss && <p className="mt-1 text-sm">Você disse: <b>“{miss}”</b></p>}
                {miss && <PhoneticDiagnosis target={target} heard={miss} english={!wantsPt} showTarget={false} />}
                {supportive ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                    <span>💡 Dica: começa por <b>“{(wantsPt ? pt : s.word.en).slice(0, 2)}…”</b></span>
                    <button onClick={() => speak(s.word.en, { slow: true })} className="flex items-center gap-1 rounded-full bg-card px-3 py-1 font-semibold"><Snail className="h-4 w-4" />Ouvir devagar</button>
                  </div>
                ) : <p className="mt-1 text-xs text-muted-foreground">Última tentativa: usa a tua memória.</p>}
              </div>
            )}
            <MicButton
              key={`${s.key}-${miss === null ? 0 : 1}`}
              disabled={!!help && picked !== (wantsPt ? pt : s.word.en)}
              lang={speechLang(wantsPt ? "pt" : "en", loc)}
              autoStart={automatic && autoStep === s.key ? autoRequest : 0}
              onListening={setListening}
              onSilence={onSilence}
              onResult={onHeard}
              answer={s.type === "sayEn" ? s.word.en : undefined}
              compact={compact}
              practice={{ text: target, lang: speechLang(wantsPt ? "pt" : "en", loc), hidden: !isTeaching,
                // Self-check after comparing with the native audio; a miss reveals the answer as usual.
                onDone: (ok) => (ok ? answer(true) : answer(false)) }}
            />
            {allowHelp && (s.type === "listen" || s.type === "inverted") && !help && (
              <button onClick={openHelp}
                className="flex items-center gap-1 text-sm font-semibold text-muted-foreground"><HelpCircle className="h-4 w-4" />Ajuda</button>
            )}
          </>
        )}
        </div>
      </div>
    </div>
  );
}
