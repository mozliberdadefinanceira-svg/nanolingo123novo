import { useEffect } from "react";
import { Pause, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProgress, readProgress, update } from "@/lib/progress";
import { guidanceVoiceOn, guideSeen } from "@/lib/guidance";
import { cancelSpeech, speakSequence, speechLang, speechRevision } from "@/lib/speech";

export function AudioInstruction({ text, auto = true, onPlay, firstVisitKey, compact = false }: { text: string; auto?: boolean; onPlay?: () => void; firstVisitKey?: string; compact?: boolean }) {
  const p = useProgress();
  const lang = speechLang("pt", p.locale);
  const enabled = guidanceVoiceOn(p);
  useEffect(() => {
    if (!auto || !enabled || (firstVisitKey && (readProgress().guidesSeen ?? []).includes(firstVisitKey))) return;
    let stop: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const play = () => {
      stop = speakSequence([{ text, lang }]);
      if (firstVisitKey) update((q) => ({ ...q, guidesSeen: guideSeen(q.guidesSeen, firstVisitKey) }));
    };
    const begin = () => {
      window.removeEventListener("pointerdown", begin);
      const revision = speechRevision();
      timer = setTimeout(() => { if (speechRevision() === revision) play(); }, 300);
    };
    // Phones require a first tap before automatic speech is allowed.
    if (navigator.userActivation?.hasBeenActive) begin();
    else window.addEventListener("pointerdown", begin, { once: true });
    return () => { clearTimeout(timer); window.removeEventListener("pointerdown", begin); stop?.(); };
  }, [text, lang, auto, enabled, firstVisitKey]);

  if (compact) return <div className="mb-1 flex items-center gap-1 rounded-xl bg-secondary px-2 py-1 text-secondary-foreground" data-audio-instruction>
    <p className="line-clamp-2 min-w-0 flex-1 text-[11px] font-semibold leading-tight">{text}</p>
    <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-muted-foreground" aria-label="Pausar orientação" title="Pausar orientação" onClick={() => cancelSpeech()}><Pause className="h-4 w-4" /></Button>
    <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-primary" aria-label="Ouvir orientação" title="Ouvir orientação" onClick={() => { if (onPlay) onPlay(); else speakSequence([{ text, lang }]); }}><Volume2 className="h-4 w-4" /></Button>
  </div>;

  return <div className="my-3 flex items-start gap-3 border-l-4 border-primary bg-secondary px-3 py-3 text-secondary-foreground" data-audio-instruction>
    <p className="min-w-0 flex-1 text-sm font-semibold leading-relaxed">{text}</p>
    <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground" aria-label="Pausar orientação" title="Pausar orientação" onClick={() => cancelSpeech()}><Pause /></Button>
    <Button variant="ghost" size="icon" className="shrink-0 text-primary" aria-label="Ouvir orientação" title="Ouvir orientação" onClick={() => { if (onPlay) onPlay(); else speakSequence([{ text, lang }]); }}><Volume2 /></Button>
  </div>;
}
