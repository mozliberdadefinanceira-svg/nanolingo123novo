import { LEVELS } from "./curriculum";

export type Locale = "mz" | "br";
export type Word = {
  id: string;
  en: string;
  pt: string;
  br?: string | undefined;
  alt?: string[] | undefined;
  /** English recognition variants; kept separate from Portuguese answers. */
  altEn?: string[] | undefined;
  /** A short real-world usage note, especially useful for idioms and reduced speech. */
  note?: string | undefined;
  /** Personal objects can have a device-local photo or an emoji visual. */
  image?: string | undefined;
  emoji?: string | undefined;
  /** Combined phrase built from expressions already learned; practised but not tracked as vocabulary. */
  combo?: boolean | undefined;
};
/** `homework` is an optional real-life mission (TPC) shown when the topic is finished. */
export type Topic = { id: string; title: string; emoji: string; words: Word[]; homework?: string; combos?: Word[] };
export type Level = { n: number; stage: string; title: string; goal: string; topics: Topic[] };

export { LEVELS };

const w = (id: string, en: string, pt: string, br?: string, alt?: string[]): Word => ({ id, en, pt, br, alt });

export const THINGS: { id: string; title: string; emoji: string; words: Word[] }[] = [
  { id: "casa", title: "Casa", emoji: "🏠", words: [
    w("house", "House", "Casa"), w("door", "Door", "Porta"), w("bed", "Bed", "Cama"),
    w("kitchen", "Kitchen", "Cozinha"), w("window", "Window", "Janela"),
  ]},
  { id: "rua", title: "Rua", emoji: "🛣️", words: [
    w("street", "Street", "Rua"), w("car", "Car", "Carro"), w("shop", "Shop", "Loja"),
    w("market", "Market", "Mercado"), w("hospital", "Hospital", "Hospital"),
  ]},
  { id: "comida", title: "Comida", emoji: "🍚", words: [
    w("rice", "Rice", "Arroz"), w("bread", "Bread", "Pão"), w("chicken", "Chicken", "Frango"),
    w("fish", "Fish", "Peixe"), w("breakfast", "Breakfast", "Pequeno-almoço", "Café da manhã"),
  ]},
  { id: "transporte", title: "Transporte", emoji: "🚌", words: [
    w("bus", "Bus", "Machimbombo", "Ônibus", ["autocarro", "chapa", "onibus"]),
    w("taxi", "Taxi", "Táxi"), w("train", "Train", "Comboio", "Trem"),
    w("bicycle", "Bicycle", "Bicicleta"), w("phone", "Phone", "Telemóvel", "Celular", ["telefone"]),
  ]},
];

export const SENTENCES = [
  "Good morning, my name is Ana",
  "Hello, how are you?",
  "Thank you, see you tomorrow",
  "Excuse me, where is the bathroom?",
  "Nice to meet you",
  "I am from Mozambique",
  "I would like rice, please",
  "Can I pay by card?",
  "Where is the bus stop?",
  "I wake up early every day",
  "I feel much better today",
  "We had a lot of fun",
  "What are your plans for tomorrow?",
  "Could you repeat that, please?",
  "That makes sense to me",
  "Would you like some coffee?",
  "My flight is delayed",
  "I have an interview tomorrow",
  "You can count on me",
  "Let's split the bill",
  "We need to figure it out",
  "To be honest, I agree",
  "What is going on here?",
  "I have no idea what happened",
  "Do not spoil the ending",
  "It is based on a true story",
  "We have a lot in common",
  "I am on my way",
];

/** Sentence Builder curve: 3 simple level-1 greetings first, then one slightly harder sentence. */
export const EASY_SENTENCES = SENTENCES.slice(0, 5);
export function builderSentences(): string[] {
  return [...shuffle(EASY_SENTENCES).slice(0, 3), ...shuffle(SENTENCES.slice(5, 12)).slice(0, 1)];
}

export const ALL_WORDS: Word[] = [
  ...LEVELS.flatMap((l) => l.topics.flatMap((t) => t.words)),
  ...THINGS.flatMap((t) => t.words),
];
export const wordById = (id: string) => ALL_WORDS.find((x) => x.id === id)!;
export const levelWords = (n: number) => LEVELS.find((l) => l.n === n)?.topics.flatMap((t) => t.words) ?? [];
export const ptOf = (word: Word, loc: Locale) => (loc === "br" && word.br ? word.br : word.pt);
export const ptAnswers = (word: Word) => [word.pt, word.br ?? word.pt, ...(word.alt ?? [])];
export const enAnswers = (word: Word) => [word.en, ...(word.altEn ?? [])];

export function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
}

/** 4 options: the correct one + 3 similar distractors (same topic first). */
export function helpOptions(word: Word, loc: Locale): string[] {
  const group =
    LEVELS.flatMap((l) => l.topics).find((t) => t.words.some((x) => x.id === word.id))?.words ??
    THINGS.find((t) => t.words.some((x) => x.id === word.id))?.words ?? [];
  const correct = ptOf(word, loc);
  const pool = [...shuffle(group), ...shuffle(ALL_WORDS)]
    .map((x) => ptOf(x, loc))
    .filter((p) => p !== correct);
  const uniq = [...new Set(pool)].slice(0, 3);
  return shuffle([correct, ...uniq]);
}

/** Navigation always names the practical theme instead of exposing dry ids like "1.1". */
export const topicLabel = (topic: Topic) => `Tema ${topic.id.split(".")[1] ?? topic.id}: ${topic.title}`;

/** Regional name for a level: "Classe" in Mozambique, "Série" in Brazil. */
export const gradeWord = (loc: Locale) => (loc === "br" ? "Série" : "Classe");
export const gradeName = (n: number, loc: Locale) => `${n}ª ${gradeWord(loc)}`;

export const T = {
  mz: { user: "utilizador", fail: "Não passaste desta vez", you: "tu", settingsLang: "Português de Moçambique" },
  br: { user: "usuário", fail: "Não foi dessa vez", you: "você", settingsLang: "Português do Brasil" },
};
