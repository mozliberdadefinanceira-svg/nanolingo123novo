import full from "@/assets/nanolingo-full.png.asset.json";
import half from "@/assets/nanolingo-half.png.asset.json";
import avatar from "@/assets/nanolingo-avatar.png.asset.json";
import { ALL_WORDS, type Word } from "./content";
import { getPersonalItems } from "./personal";
import type { Progress } from "./progress";
import { rewardWords } from "./rewards";

export const MASCOT_ASSETS = { full: full.url, half: half.url, avatar: avatar.url };
export const MENTOR_GREETING = "Hi! I'm NanoLingo. Let's learn together. You've got this!";

/** The notebook contains practiced and pinned vocabulary, plus personal objects. */
export function bookWords(p: Progress): Word[] {
  const ids = new Set([...Object.keys(p.words), ...(p.focus ?? [])]);
  const practiced = ALL_WORDS.filter((w) => ids.has(w.id));
  const base = practiced.length ? practiced : ALL_WORDS.slice(0, 6);
  return [...new Map([...base, ...getPersonalItems(), ...rewardWords(p.rewards)].map((w) => [w.id, w])).values()];
}
export type MentorLine = { pt: string; en: string };
export const MENTOR_LINES: Record<"welcome" | "win" | "book" | "streak", MentorLine[]> = {
  welcome: [
    { pt: "Olá! Vamos aprender juntos?", en: "Hi! I'm NanoLingo. Let's learn together!" },
    { pt: "Que bom ver-te de novo!", en: "Welcome back! I missed you." },
    { pt: "Pronto para mais um passo?", en: "Ready for one more step? You've got this!" },
    { pt: "A tua voz faz falta aqui!", en: "Hello, friend! Let's speak some English today." },
  ],
  win: [
    { pt: "Olha o que já conquistaste! Tenho orgulho de ti.", en: "Look at you! I'm so proud of you." },
    { pt: "Incrível! A tua voz está cada vez mais forte.", en: "Amazing! Your voice is getting stronger." },
    { pt: "Mais um tema no bolso. Boa!", en: "Great job! One more topic done." },
    { pt: "Assim é que se faz! Continua.", en: "Awesome work! Keep it up." },
  ],
  book: [
    { pt: "Aqui guardo tudo o que já aprendeste.", en: "Here is everything you've learned." },
    { pt: "Abre, procura e ouve outra vez.", en: "Let's open the book and listen again." },
    { pt: "Escreve aqui as tuas descobertas!", en: "Write down your discoveries here!" },
  ],
  streak: [
    { pt: "dias seguidos! Estás imparável!", en: "What a streak! You're on fire!" },
    { pt: "dias seguidos! Que constância bonita.", en: "Day after day. I'm so proud of you!" },
  ],
};
export const mentorLine = (kind: keyof typeof MENTOR_LINES, seed: number): MentorLine => {
  const list = MENTOR_LINES[kind];
  return list[Math.abs(seed) % list.length]!;
};
/** Speaks a mentor line only when the learner keeps NanoLingo's voice on (default on). */
export const mentorVoiceOn = (p: Progress) => p.mentorVoice !== false;
