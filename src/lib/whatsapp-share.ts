import { inviteLink } from "./referral";

export const PUBLIC_APP_ORIGIN = "https://nanolingo.lovable.app";

export function progressShareMessage({ streakDays, xp, code, achievement }: {
  streakDays: number; xp: number; code: string; achievement?: string;
}) {
  return [
    achievement ? `🎉 ${achievement} no NanoLingo!` : "🎉 Estou a aprender inglês com a minha voz no NanoLingo!",
    `🔥 ${streakDays} ${streakDays === 1 ? "dia" : "dias"} de ofensiva · ⭐ ${xp} XP acumulados`,
    "Vem aprender inglês comigo!",
    `O meu código de convite: ${code}`,
    inviteLink(PUBLIC_APP_ORIGIN, code),
  ].join("\n\n");
}

export const whatsappShareLink = (message: string) => `https://wa.me/?text=${encodeURIComponent(message)}`;