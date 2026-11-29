import type { Word } from "./content";

export type Reward = { id: string; kind: "title"; title: string; emoji: string } | { id: string; kind: "expression"; word: Word; emoji: string };
export type RewardCollection = { ids: string[]; claims: string[] };
export const REWARDS: Reward[] = [
  { id: "voice-gold", kind: "title", title: "Voz de Ouro", emoji: "🏅" },
  { id: "movie-master", kind: "title", title: "Mestre dos Filmes", emoji: "🎬" },
  { id: "combo-star", kind: "title", title: "Estrela dos Combos", emoji: "🌟" },
  { id: "brave-voice", kind: "title", title: "Voz Sem Medo", emoji: "🦁" },
  { id: "you-bet", kind: "expression", emoji: "🤝", word: { id: "reward-you-bet", en: "You bet!", pt: "Claro! / Com certeza!", note: "Resposta informal americana a um agradecimento ou pedido. Ex.: Thanks! — You bet!" } },
  { id: "rain-check", kind: "expression", emoji: "🌧️", word: { id: "reward-rain-check", en: "Can I take a rain check?", pt: "Podemos deixar para outra altura?", br: "Podemos deixar para outra hora?", note: "Recusa gentil de um convite, mostrando vontade de aceitar numa próxima vez." } },
  { id: "ballpark", kind: "expression", emoji: "⚾", word: { id: "reward-ballpark", en: "Give me a ballpark figure.", pt: "Dá-me um valor aproximado.", br: "Me dá um valor aproximado.", note: "Expressão americana para pedir uma estimativa, não um número exato." } },
  { id: "hang-tight", kind: "expression", emoji: "⏳", word: { id: "reward-hang-tight", en: "Hang tight!", pt: "Espera só um bocadinho!", br: "Espera só um pouquinho!", note: "Informal: pede a alguém que espere com paciência. Ex.: Hang tight, I'll be right back." } },
  { id: "on-the-fence", kind: "expression", emoji: "🤔", word: { id: "reward-on-the-fence", en: "I'm on the fence.", pt: "Ainda estou indeciso.", note: "Ainda não escolheste entre duas opções. Não descreve uma cerca literal." } },
  { id: "piece-of-cake", kind: "expression", emoji: "🍰", word: { id: "reward-piece-of-cake", en: "It's a piece of cake!", pt: "É muito fácil!", note: "Informal, comum nos EUA: algo simples de fazer." } },
  { id: "hit-the-books", kind: "expression", emoji: "📚", word: { id: "reward-hit-the-books", en: "Time to hit the books!", pt: "Hora de estudar!", note: "Expressão informal: começar a estudar com atenção." } },
  { id: "out-of-the-blue", kind: "expression", emoji: "✨", word: { id: "reward-out-of-the-blue", en: "Out of the blue", pt: "De repente / Sem esperar", note: "Algo inesperado. Ex.: She called me out of the blue." } },
];
export type GameAchievement = "combo" | "record" | "win";
export function gameAchievement({ combo, score, previousHigh, finished, won = false }: { combo: number; score: number; previousHigh: number; finished: boolean; won?: boolean }): GameAchievement | null {
  if (finished) return score > previousHigh && score > 0 ? "record" : won && score > 0 ? "win" : null;
  return combo >= 3 ? "combo" : null;
}
export function rewardFor(collection: RewardCollection | undefined, draw: number): Reward | null {
  const available = REWARDS.filter((reward) => !(collection?.ids ?? []).includes(reward.id));
  if (!available.length) return null;
  return available[Math.min(available.length - 1, Math.max(0, Math.floor(draw * available.length)))] ?? null;
}
export function claimReward(collection: RewardCollection | undefined, event: string, draw: number) {
  const current = collection ?? { ids: [], claims: [] };
  if (current.claims.includes(event)) return { collection: current, reward: null };
  const reward = rewardFor(current, draw);
  if (!reward) return { collection: current, reward: null };
  return { reward, collection: { ids: [...current.ids, reward.id], claims: [...current.claims, event].slice(-100) } };
}
export const collectedRewards = (collection: RewardCollection | undefined) => REWARDS.filter((reward) => collection?.ids.includes(reward.id));
export const rewardWords = (collection: RewardCollection | undefined): Word[] => collectedRewards(collection).flatMap((reward) => reward.kind === "expression" ? [reward.word] : []);