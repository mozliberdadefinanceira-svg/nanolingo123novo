import { useEffect, useRef, useState } from "react";
import { Mic, Square, Play, Volume2, Check, RotateCcw, X } from "lucide-react";
import { startRecording, recorderSupported, type Recording, type RecordedTake } from "@/lib/mirror";
import { SaveVoiceCapsule } from "@/components/VoiceCapsule";
import { speak, cancelSpeech } from "@/lib/speech";
import { addSpoken } from "@/lib/progress";

export type PracticeTarget = { text: string; lang: string; hidden?: boolean; onDone: (ok: boolean) => void };

const AUTO_STOP_MS = 6000;

/**
 * Offline speaking practice: records locally with MediaRecorder (no internet, no data), shows the
 * live waveform, lets the learner compare their take with the native audio and confirm it.
 * Never blocks: if recording is impossible the learner can still say it aloud and confirm.
 */
export function OfflinePractice({ text, lang, hidden = false, onDone }: PracticeTarget) {
  const [phase, setPhase] = useState<"idle" | "recording" | "done">("idle");
  const [level, setLevel] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [take, setTake] = useState<RecordedTake | null>(null);
  const rec = useRef<Recording | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const seconds = useRef(0);
  const mounted = useRef(true);
  const english = lang.startsWith("en");
  const canRecord = recorderSupported();

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; clearTimeout(timer.current); void rec.current?.stop(); }; }, []);

  async function record() {
    cancelSpeech();
    setFailed(false); setUrl(null); setTake(null); setPhase("recording");
    const r = startRecording((value) => { if (mounted.current) setLevel(value); });
    rec.current = r;
    if (!(await r.ready)) { rec.current = null; if (mounted.current) { setFailed(true); setPhase("done"); } return; }
    if (!mounted.current) { void r.stop(); return; }
    timer.current = setTimeout(() => void finish(), AUTO_STOP_MS);
  }
  async function finish() {
    clearTimeout(timer.current);
    const r = rec.current; rec.current = null;
    if (!r) return;
    const out = await r.stop();
    if (!mounted.current) return;
    seconds.current = out.seconds;
    setUrl(out.url); setTake(out); setPhase("done");
  }
  const native = () => speak(text, english ? {} : { lang });
  const confirm = (ok: boolean) => { if (ok) addSpoken(Math.max(1, seconds.current)); onDone(ok); };

  return (
    <div className="w-full rounded-2xl border-2 border-primary/30 bg-card p-4 text-left" data-testid="offline-practice">
      <p className="text-xs font-bold uppercase tracking-wider text-primary">📴 Prática de voz offline · sem gastar megas</p>
      {phase === "idle" && <>
        <p className="mt-1 text-sm text-muted-foreground">
          {hidden ? "Grava a tua resposta. Depois mostro a certa para comparares." : <>Ouve a nativa, grava-te a dizer <b>“{text}”</b> e compara.</>}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {!hidden && <button onClick={native} className="flex items-center gap-1 rounded-xl bg-secondary px-3 py-2 text-sm font-bold text-secondary-foreground"><Volume2 className="h-4 w-4" />Ouvir nativa</button>}
          <button onClick={() => void (canRecord ? record() : (setFailed(true), setPhase("done")))} className="flex items-center gap-1 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"><Mic className="h-4 w-4" />Gravar a minha voz</button>
        </div>
      </>}
      {phase === "recording" && (
        <div className="mt-2 flex flex-col items-center gap-2" aria-live="polite">
          <div className="flex h-12 items-center gap-1" aria-hidden="true">
            {[0.5, 0.8, 1, 0.7, 0.9, 0.6, 1, 0.75, 0.55].map((f, i) => (
              <span key={i} className="w-1.5 rounded-full bg-destructive transition-[height] duration-75" style={{ height: `${Math.max(12, Math.min(100, level * f * 140))}%` }} />
            ))}
          </div>
          <p className="font-display text-lg font-bold text-destructive">● Gravando… fala agora</p>
          <button onClick={() => void finish()} className="flex items-center gap-1 rounded-xl bg-destructive px-4 py-2 text-sm font-bold text-primary-foreground"><Square className="h-4 w-4" />Parar</button>
        </div>
      )}
      {phase === "done" && <>
        {failed
          ? <p className="mt-1 text-sm">Não consegui gravar neste aparelho (verifica o cadeado 🔒 do navegador). Diz em voz alta e confirma — não te vou travar. 💜</p>
          : <p className="mt-1 text-sm text-muted-foreground">Ouve as duas e compara a pronúncia.</p>}
        {hidden && <p className="mt-2 rounded-xl bg-success/10 px-3 py-2">Resposta certa: <b className="font-display text-lg">{text}</b></p>}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button disabled={!url} onClick={() => { if (url) { cancelSpeech(); void new Audio(url).play(); } }} className="flex items-center justify-center gap-1 rounded-xl bg-secondary py-2 text-sm font-bold text-secondary-foreground disabled:opacity-40"><Play className="h-4 w-4" />A minha voz</button>
          <button onClick={native} className="flex items-center justify-center gap-1 rounded-xl bg-secondary py-2 text-sm font-bold text-secondary-foreground"><Volume2 className="h-4 w-4" />Nativa {english ? "🇺🇸" : ""}</button>
        </div>
        {take?.blob && <SaveVoiceCapsule key={take.url} text={text} lang={lang} take={take} />}
        <button onClick={() => confirm(true)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-success py-3 font-bold text-primary-foreground"><Check className="h-5 w-5" />{hidden ? "Acertei!" : "Falei! Pronúncia conferida"}</button>
        <div className="mt-2 flex justify-center gap-4 text-sm font-semibold text-muted-foreground">
          <button onClick={() => void record()} className="flex items-center gap-1"><RotateCcw className="h-4 w-4" />Gravar de novo</button>
          {hidden && <button onClick={() => confirm(false)} className="flex items-center gap-1"><X className="h-4 w-4" />Errei</button>}
        </div>
      </>}
    </div>
  );
}
