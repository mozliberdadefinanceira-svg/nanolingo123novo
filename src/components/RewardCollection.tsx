import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProgress } from "@/lib/progress";
import { collectedRewards } from "@/lib/rewards";
import { ptOf } from "@/lib/content";
import { speak } from "@/lib/speech";
import { pronunciationGuide } from "@/lib/pronunciation";

export function RewardCollection() {
  const p = useProgress();
  const rewards = collectedRewards(p.rewards);
  return <div className="space-y-3" aria-label="Coleção de recompensas">
    <h3 className="font-display text-xl font-bold">O meu tesouro · {rewards.length}</h3>
    {!rewards.length && <p className="text-sm text-muted-foreground">O primeiro tesouro está à tua espera nos jogos.</p>}
    <div className="grid grid-cols-2 gap-2">{rewards.filter((reward) => reward.kind === "title").map((reward) => reward.kind === "title" && <div key={reward.id} className="rounded-lg border border-accent/40 bg-accent/10 p-3 text-center"><span className="text-3xl" aria-hidden="true">{reward.emoji}</span><p className="mt-2 break-words font-display font-bold">{reward.title}</p><p className="text-xs text-muted-foreground">Título conquistado</p></div>)}</div>
    <div className="divide-y divide-border">{rewards.map((reward) => reward.kind === "expression" && <div key={reward.id} className="py-3">
      <div className="flex items-start gap-2"><p className="min-w-0 flex-1 break-words font-bold">{reward.emoji} {reward.word.en}</p><Button variant="ghost" size="icon" title={`Ouvir ${reward.word.en}`} aria-label={`Ouvir coleção: ${reward.word.en}`} onClick={() => speak(reward.word.en, { lang: "en-US" })}><Volume2 /></Button></div>
      <p className="text-sm">{ptOf(reward.word, p.locale)}</p><p className="text-xs text-primary">{pronunciationGuide(reward.word.en)}</p><p className="mt-1 text-xs text-muted-foreground">{reward.word.note}</p>
    </div>)}</div>
  </div>;
}