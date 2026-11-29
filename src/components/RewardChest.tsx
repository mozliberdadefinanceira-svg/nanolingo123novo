import { useEffect, useRef, useState } from "react";
import { LockKeyhole, Sparkles, Volume2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Mascot } from "@/components/Mentor";
import { Confetti } from "@/components/Confetti";
import { useProgress, update } from "@/lib/progress";
import { claimReward, gameAchievement, rewardFor, type GameAchievement, type Reward } from "@/lib/rewards";
import { cancelSpeech, speak, sfx, speechLang } from "@/lib/speech";
import { vibrate } from "@/lib/celebration";
import { ptOf } from "@/lib/content";

type GameState = { combo: number; score: number; previousHigh: number; finished: boolean; won?: boolean; run?: number };
export function useGameRewards(state: GameState) {
  const p = useProgress();
  const [pending, setPending] = useState<{ event: string; kind: GameAchievement } | null>(null);
  const seen = useRef(new Set<string>());
  const id = useRef("");
  const kind = gameAchievement(state);
  useEffect(() => {
    if (!id.current) id.current = crypto.randomUUID();
    if (!kind || pending || !rewardFor(p.rewards, 0)) return;
    const event = `${id.current}:${state.run ?? 0}:${kind === "combo" ? "combo" : "finish"}`;
    if (seen.current.has(event)) return;
    seen.current.add(event); cancelSpeech();
    setPending({ event, kind });
  }, [kind, state.run, pending, p.rewards]);
  return { paused: pending !== null, chest: pending ? <RewardChest key={pending.event} {...pending} onClose={() => setPending(null)} /> : null };
}

function RewardChest({ event, kind, onClose }: { event: string; kind: GameAchievement; onClose: () => void }) {
  const p = useProgress();
  const [reward, setReward] = useState<Reward | null>(null);
  const [empty, setEmpty] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const title = reward ? (reward.kind === "title" ? reward.title : reward.word.en) : "Baú surpresa!";
  return <Dialog open onOpenChange={(open) => { if (!open) { cancelSpeech(); onClose(); } }}>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg text-center">
      {reward && <Confetti />}
      <DialogTitle className="break-words font-display text-2xl">{title}</DialogTitle>
      <DialogDescription>{kind === "combo" ? "Três acertos seguidos. Este momento é teu!" : kind === "record" ? "Novo recorde. Que orgulho do teu caminho!" : "Partida vencida. Uma surpresa para ti!"}</DialogDescription>
      <div className={`reward-chest relative mx-auto flex h-32 w-40 items-center justify-center rounded-lg border-4 border-accent bg-secondary ${reward ? "reward-chest-open" : ""}`} aria-hidden="true"><span className="chest-lid absolute inset-x-0 top-0 h-10 rounded-t border-b-4 border-accent bg-accent/20" />{reward ? <span className="relative text-6xl">{reward.emoji}</span> : <LockKeyhole className="relative mt-6 h-12 w-12 text-accent" />}</div>
      {reward ? <>
        <div className="flex items-center justify-center gap-3"><Mascot crop="avatar" celebrating className="w-20" /><p className="text-left text-sm font-semibold">Guardado no teu Livro B2. Mais uma conquista tua!</p></div>
        {reward.kind === "expression" && <><p className="font-semibold">{ptOf(reward.word, p.locale)}</p><p className="text-sm text-muted-foreground">{reward.word.note}</p><Button variant="secondary" onClick={() => { if (reward.kind === "expression") speak(reward.word.en, { lang: "en-US" }); }}><Volume2 />Ouvir expressão</Button></>}
        {reward.kind === "title" && <p className="text-sm text-muted-foreground">Título colecionável conquistado</p>}
      </> : empty ? <p>A tua coleção já tem todos os tesouros. Continua a brilhar!</p> : <Button onClick={() => {
        if (busy.current) return;
        busy.current = true; setError("");
        let obtained: Reward | null = null;
        try {
          update((current) => { const result = claimReward(current.rewards, event, Math.random()); obtained = result.reward; return { ...current, rewards: result.collection }; });
          setReward(obtained); setEmpty(!obtained);
          if (obtained) { sfx("win"); vibrate("triumph"); if (p.mentorVoice !== false) speak("Que orgulho de ti! O teu tesouro ficou guardado no Livro B dois.", { lang: speechLang("pt", p.locale) }); }
        } catch { busy.current = false; setError("Não consegui guardar o tesouro. Liberta espaço no aparelho e tenta outra vez."); }
      }}><Sparkles />Abrir o meu baú</Button>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button variant="ghost" onClick={() => { cancelSpeech(); onClose(); }}>{reward || empty ? "Continuar" : "Agora não"}</Button>
    </DialogContent>
  </Dialog>;
}