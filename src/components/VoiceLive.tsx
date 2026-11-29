import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Keyboard, Stethoscope, Volume2, WifiOff } from "lucide-react";
import { speak, type ListenError } from "@/lib/speech";
import { OfflinePractice, type PracticeTarget } from "@/components/OfflinePractice";

/** Recognition can't work here at all, so offline practice opens on its own. */
const AUTO_PRACTICE: ListenError[] = ["offline", "unsupported", "language"];
/** The mic itself is unavailable: recording would fail too. */
const NO_MIC: ListenError[] = ["not-allowed", "audio-capture"];

/** Live feedback while the learner speaks (from recognition events, no second audio stream) and a way out when nothing was heard. */
export function VoiceLive({ on, ready = true, speaking, interim, message, error, onKeyboard, answer, practice, compact = false }: {
  on: boolean; ready?: boolean; speaking: boolean; interim: string; message: string | null; error?: ListenError | null;
  onKeyboard?: (() => void) | undefined; answer?: string | undefined; practice?: PracticeTarget | undefined; compact?: boolean;
}) {
  const [openPractice, setOpenPractice] = useState(false);
  if (!on && !message) return null;
  const canPractice = !!practice && !!error && !NO_MIC.includes(error);
  const showPractice = canPractice && (openPractice || AUTO_PRACTICE.includes(error!));
  return (
    <div className={compact ? "flex w-full max-w-sm flex-col items-center gap-1" : "flex w-full max-w-sm flex-col items-center gap-2"} aria-live="polite">
      {on && <>
        {ready
          ? <p className="text-xs font-bold uppercase tracking-wider text-success">🟢 Pode falar agora!</p>
          : <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">⏳ A ligar microfone…</p>}
        <div className={compact ? "flex h-5 items-center gap-1" : "flex h-10 items-center gap-1"} aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <span key={i} className={`h-full w-1.5 origin-center rounded-full bg-accent ${speaking ? "voice-bar" : "scale-y-[0.25] opacity-60"}`} style={{ animationDelay: `${(i % 5) * 0.11}s` }} />
          ))}
        </div>
        <p className={compact ? "min-h-4 text-center font-display text-sm font-bold" : "min-h-6 text-center font-display text-lg font-bold"}>{interim || <span className={compact ? "text-[11px] font-semibold text-muted-foreground" : "text-sm font-semibold text-muted-foreground"}>{!ready ? "Espera o sinal verde…" : speaking ? "A ouvir a tua voz…" : "Fala agora — tens uns segundos para começar."}</span>}</p>
      </>}
      {!on && message && (
        <div role="alert" className="w-full rounded-2xl bg-secondary px-4 py-3 text-center text-sm font-semibold text-secondary-foreground">
          <p>{error === "offline" ? "📴" : "🎙️"} {message}</p>
          {error === "not-allowed" && (
            <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-left text-xs font-normal">
              <li>Toca no cadeado 🔒 (ou ⓘ) à esquerda do endereço.</li>
              <li>Abre “Permissões” e muda Microfone para <b>Permitir</b>.</li>
              <li>Volta aqui e toca de novo no microfone.</li>
            </ol>
          )}
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {canPractice && !showPractice && <button onClick={() => setOpenPractice(true)} className="flex items-center gap-1 rounded-xl bg-primary px-3 py-2 font-bold text-primary-foreground"><WifiOff className="h-4 w-4" />Praticar offline</button>}
            {onKeyboard && <button onClick={onKeyboard} className={`flex items-center gap-1 rounded-xl px-3 py-2 font-bold ${canPractice ? "border-2 border-primary text-primary" : "bg-primary text-primary-foreground"}`}><Keyboard className="h-4 w-4" />Escrever no teclado</button>}
            {answer && !showPractice && <button onClick={() => speak(answer)} className="flex items-center gap-1 rounded-xl border-2 border-primary px-3 py-2 font-bold text-primary"><Volume2 className="h-4 w-4" />Ouvir a pronúncia</button>}
            <Link to="/definicoes" hash="microfone" className="flex items-center gap-1 rounded-xl px-3 py-2 underline"><Stethoscope className="h-4 w-4" />Testar microfone</Link>
          </div>
        </div>
      )}
      {!on && showPractice && practice && <OfflinePractice {...practice} />}
    </div>
  );
}
