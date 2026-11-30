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

export type GreetingInfo = { name?: string; streakDays: number; spokenMinutes: number; review: number; awayDays?: number };

/** Fixed recordings keep the spoken welcome identical to the bubble on every device. */
export function greetingText(kind: GreetingKind, _info: GreetingInfo) {
  if (kind === "first") return "Bem-vindo ao NanoLingo! Eu sou o teu colega de inglês. Toca na tua primeira lição: eu falo, tu repetes em voz alta, e eu corrijo e avanço sozinho.";
  if (kind === "away") return "Que saudades! Não faz mal teres parado. Uma lição curta hoje já recupera o teu ritmo.";
  return "Que bom te ver de volta! Vamos continuar o teu inglês com uma lição curta?";
}

/** Personal progress remains visible beside the fixed spoken welcome, without requiring synthetic speech. */
export function greetingProgress(kind: GreetingKind, info: GreetingInfo): string {
  const details: string[] = [];
  if (kind === "away" && info.awayDays) details.push(`${info.awayDays} dias sem treinar`);
  if (kind === "daily") details.push(info.spokenMinutes ? `Hoje já falaste ${info.spokenMinutes} ${info.spokenMinutes === 1 ? "minuto" : "minutos"}` : "Hoje ainda não treinaste");
  if (info.streakDays >= 2) details.push(`${info.streakDays} dias seguidos`);
  if (info.review) details.push(`${info.review} ${info.review === 1 ? "palavra" : "palavras"} para rever`);
  return details.join(" · ");
}

export const awayDays = (p: Pick<Progress, "lastDay" | "greetedDay">, day: string) => {
  const last = [p.lastDay, p.greetedDay].filter((d): d is string => !!d).sort().at(-1);
  return last ? daysBetween(last, day) : 0;
};
