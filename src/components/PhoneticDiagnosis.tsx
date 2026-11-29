import { Volume2 } from "lucide-react";
import { diagnose } from "@/lib/diagnosis";
import { speak } from "@/lib/speech";

/** Syllable-by-syllable view of what was said right (green) and where it slipped (red), plus short tips. */
export function PhoneticDiagnosis({ target, heard, english = true, showTarget = true }: { target: string; heard: string; english?: boolean; showTarget?: boolean }) {
  const d = diagnose(target, heard, english);
  return (
    <div className="mt-3 rounded-2xl bg-card/80 p-3 text-left" aria-label="Diagnóstico de pronúncia">
      {showTarget && (
        <>
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Diagnóstico por sílaba</p>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-2">
            {d.words.map((w, i) => (
              <button key={i} type="button" onClick={() => english && speak(w.word, { slow: true })} className="flex items-center gap-0.5" aria-label={`${w.word}: ${w.ok ? "certo" : "a corrigir"}`}>
                {w.chunks.map((c, j) => (
                  <span key={j} data-ok={c.ok} className={`rounded-md px-1.5 py-0.5 font-display text-lg font-bold ${c.ok ? "bg-success/20 text-success" : "bg-destructive/15 text-destructive underline decoration-wavy"}`}>{c.text}</span>
                ))}
                {english && <Volume2 className="ml-1 h-4 w-4 text-muted-foreground" />}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Verde = certo · Vermelho = onde houve deslize</p>
        </>
      )}
      {d.tips.map((t) => <p key={t} className="mt-2 text-sm">💡 {t}</p>)}
    </div>
  );
}
