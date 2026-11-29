import type { Progress } from "@/lib/progress";

/** Days away that switch the greeting to the "come back" encouragement. */
export const AWAY_DAYS = 3;
export type GreetingKind = "first" | "daily" | "away";

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);

/** Which greeting to show today, or null when already greeted today. */
export function greetingKind(p: Pick<Progress, "lastDay" | "greetedDay" | "xp">, day: string): GreetingKind | null {
  if (p.greetedDay === day) return null;
  const last = [p.lastDay, p.greetedDay].filter((d): d is string => !!d).sort().at(-1);
  if (!last && !p.xp) return "first";
  if (last && daysBetween(last, day) >= AWAY_DAYS) return "away";
  return "daily";
}

export function greetingText(kind: GreetingKind, info: { name?: string; streakDays: number; spokenMinutes: number; review: number; awayDays?: number }) {
  const hi = info.name ? `, ${info.name}` : "";
  if (kind === "first") return `Bem-vindo ao NanoLingo${hi}! Eu sou o teu colega de inglês. Toca na tua primeira lição: eu falo, tu repetes em voz alta, e eu corrijo e avanço sozinho.`;
  if (kind === "away") return `Que saudades${hi}! Ficaste ${info.awayDays ?? AWAY_DAYS} dias sem treinar, mas não faz mal. Uma lição curta hoje já recupera o teu ritmo.${info.review ? ` Tens ${info.review} palavras à tua espera na revisão.` : ""}`;
  const today = info.spokenMinutes ? `Hoje já falaste ${info.spokenMinutes} ${info.spokenMinutes === 1 ? "minuto" : "minutos"}.` : "Hoje ainda não treinaste — bora começar?";
  const streak = info.streakDays >= 2 ? ` Estás com ${info.streakDays} dias seguidos!` : "";
  return `Que bom te ver de volta${hi}! ${today}${streak}${info.review ? ` Tens ${info.review} palavras para rever.` : ""}`;
}

export const awayDays = (p: Pick<Progress, "lastDay" | "greetedDay">, day: string) => {
  const last = [p.lastDay, p.greetedDay].filter((d): d is string => !!d).sort().at(-1);
  return last ? daysBetween(last, day) : 0;
};
