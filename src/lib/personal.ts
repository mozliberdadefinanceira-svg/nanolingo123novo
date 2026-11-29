import { useSyncExternalStore } from "react";
import type { Locale, Word } from "./content";
import { normalize, recognitionAlternatives } from "./speech";
import { accountKey, subscribeAccount } from "./local-account";

export type PersonalItem = Word & { custom?: boolean };

export const DEFAULT_PERSONAL_ITEMS: PersonalItem[] = [
  { id: "personal-phone", en: "Cell phone", pt: "Telemóvel", br: "Celular", alt: ["telefone", ...recognitionAlternatives("Telemóvel"), ...recognitionAlternatives("Celular")], altEn: recognitionAlternatives("Cell phone"), emoji: "📱" },
  { id: "personal-water", en: "Water", pt: "Água", alt: recognitionAlternatives("Água"), altEn: recognitionAlternatives("Water"), emoji: "💧" },
  { id: "personal-key", en: "Key", pt: "Chave", alt: recognitionAlternatives("Chave"), altEn: recognitionAlternatives("Key"), emoji: "🔑" },
  { id: "personal-bed", en: "Bed", pt: "Cama", alt: recognitionAlternatives("Cama"), altEn: recognitionAlternatives("Bed"), emoji: "🛏️" },
];

function withRecognitionVariants(item: PersonalItem): PersonalItem {
  return { ...item,
    alt: [...new Set([...(item.alt ?? []), ...recognitionAlternatives(item.pt), ...recognitionAlternatives(item.br ?? item.pt)])],
    altEn: [...new Set([...(item.altEn ?? []), ...recognitionAlternatives(item.en)])],
  };
}

const CUSTOM_KEY = "nanolingo:personal:v1";
const WARMUP_KEY = "nanolingo:warmup-day:v1";
const listeners = new Set<() => void>();
let customCache: PersonalItem[] | null = null;
let itemsCache: PersonalItem[] | null = null;
subscribeAccount(() => { customCache = null; itemsCache = null; notify(); });

function readCustom(): PersonalItem[] {
  if (customCache) return customCache;
  try {
    const value: unknown = JSON.parse(localStorage.getItem(accountKey(CUSTOM_KEY)) || "[]");
    customCache = Array.isArray(value)
      ? value.filter((item): item is PersonalItem => !!item && typeof item === "object" &&
          "id" in item && "en" in item && "pt" in item &&
          typeof item.id === "string" && typeof item.en === "string" && typeof item.pt === "string").map(withRecognitionVariants)
      : [];
  } catch {
    customCache = [];
  }
  return customCache;
}

function notify() {
  listeners.forEach((listener) => listener());
}

export function getPersonalItems(): PersonalItem[] {
  itemsCache ??= [...DEFAULT_PERSONAL_ITEMS, ...readCustom()];
  return itemsCache;
}

export function usePersonalItems() {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
    getPersonalItems,
    () => DEFAULT_PERSONAL_ITEMS,
  );
}

export function addPersonalItem(item: PersonalItem) {
  const next = [...readCustom(), withRecognitionVariants({ ...item, custom: true })];
  localStorage.setItem(accountKey(CUSTOM_KEY), JSON.stringify(next));
  customCache = next;
  itemsCache = [...DEFAULT_PERSONAL_ITEMS, ...next];
  notify();
}

export function removePersonalItem(id: string) {
  const next = readCustom().filter((item) => item.id !== id);
  localStorage.setItem(accountKey(CUSTOM_KEY), JSON.stringify(next));
  customCache = next;
  itemsCache = [...DEFAULT_PERSONAL_ITEMS, ...next];
  notify();
}

export function clearCustomPersonalItems() {
  localStorage.removeItem(accountKey(CUSTOM_KEY));
  customCache = [];
  itemsCache = DEFAULT_PERSONAL_ITEMS;
  notify();
}

const OBJECT_TRANSLATIONS: Record<string, string> = {
  agua: "Water", bolsa: "Bag", bone: "Cap", cadeira: "Chair", caderno: "Notebook", cama: "Bed",
  camisa: "Shirt", camiseta: "T-shirt", caneta: "Pen", carregador: "Charger", carteira: "Wallet",
  casa: "House", casaco: "Jacket", celular: "Cell phone", chapeu: "Hat", chave: "Key", chaves: "Keys",
  computador: "Computer", copo: "Glass", cordao: "Necklace", documento: "Document", escova: "Brush",
  "escova de dentes": "Toothbrush", espelho: "Mirror", faca: "Knife", fone: "Headphones",
  "fone de ouvido": "Headphones", garfo: "Fork", garrafa: "Bottle", gel: "Hand sanitizer",
  guarda: "Umbrella", "guarda chuva": "Umbrella", janela: "Window", lapis: "Pencil", livro: "Book",
  mala: "Suitcase", manto: "Blanket", maquina: "Machine", mesa: "Table", mochila: "Backpack",
  oculos: "Glasses", panela: "Pot", papel: "Paper", passaporte: "Passport", pasta: "Folder",
  porta: "Door", prato: "Plate", quadro: "Picture", relogio: "Watch", roupa: "Clothes",
  sabonete: "Soap", sapato: "Shoe", sapatos: "Shoes", sofa: "Couch", telefone: "Phone",
  telemovel: "Cell phone", televisao: "TV", toalha: "Towel", travesseiro: "Pillow",
};

const OBJECT_EMOJIS: Record<string, string> = {
  water: "💧", bed: "🛏️", key: "🔑", keys: "🔑", "cell phone": "📱", phone: "☎️", book: "📖", bag: "👜",
  backpack: "🎒", chair: "🪑", shirt: "👕", "t-shirt": "👕", pen: "🖊️", pencil: "✏️", charger: "🔌",
  wallet: "👛", house: "🏠", jacket: "🧥", hat: "👒", cap: "🧢", computer: "💻", glass: "🥛", bottle: "🍼",
  knife: "🔪", fork: "🍴", mirror: "🪞", toothbrush: "🪥", umbrella: "☂️", window: "🪟", door: "🚪",
  table: "🍽️", plate: "🍽️", glasses: "👓", watch: "⌚", clothes: "👚", soap: "🧼", shoe: "👟", shoes: "👟",
  couch: "🛋️", tv: "📺", towel: "🧺", pillow: "🛏️", passport: "🛂", paper: "📄", document: "📄",
  headphones: "🎧", suitcase: "🧳", notebook: "📓", pot: "🍲", blanket: "🛌", necklace: "📿", car: "🚗",
};
/** Emoji used when the learner registers an object without a photo. */
export const emojiForObject = (english: string) => OBJECT_EMOJIS[english.trim().toLowerCase()] ?? "📦";

/** Offline translation for common personal objects; the learner can edit every suggestion. */
export function translateObjectName(name: string): string | null {
  return OBJECT_TRANSLATIONS[normalize(name)] ?? null;
}

export function createPersonalItem(name: string, english: string, image?: string): PersonalItem {
  return withRecognitionVariants({
    id: `personal-custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    en: english.trim(), pt: name.trim(), ...(image ? { image } : {}), emoji: emojiForObject(english), custom: true,
  });
}

export function selectPersonalItems(items: PersonalItem[], count = 2): PersonalItem[] {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

export function localDay(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Stable daily selection, so reopening the warm-up keeps the same objects. */
export function dailyPersonalItems(items: PersonalItem[], day = localDay()): PersonalItem[] {
  if (items.length <= 2) return items;
  const seed = [...day].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const start = seed % items.length;
  return [items[start]!, items[(start + 1) % items.length]!];
}

export const warmupDue = () => localStorage.getItem(accountKey(WARMUP_KEY)) !== localDay();
export function finishWarmup() { localStorage.setItem(accountKey(WARMUP_KEY), localDay()); }
export function dismissWarmup() { localStorage.setItem(accountKey(WARMUP_KEY), localDay()); }

export function personalName(item: PersonalItem, locale: Locale) {
  return locale === "br" && item.br ? item.br : item.pt;
}
