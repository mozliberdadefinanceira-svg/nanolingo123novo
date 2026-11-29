import { useSyncExternalStore } from "react";
import { type Locale, LEVELS, levelWords } from "./content";
import type { RewardCollection } from "./rewards";
import { accountKey, subscribeAccount } from "./local-account";

export type WordStat = { correct: number; wrong: number; streak: number; status: "green" | "yellow" | "red"; box?: number; due?: string };

/** Spaced repetition: days until the next review for each Leitner box (box 0 = due today). */
export const SR_INTERVALS = [0, 1, 3, 7, 14, 30];
export const addDays = (day: string, n: number) => new Date(Date.parse(day + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export type Progress = {
  locale: Locale; xp: number; streakDays: number; lastDay: string | null;
  words: Record<string, WordStat>; topicsDone: string[]; examsPassed: number[];
  feverHigh?: number;
  matchHigh?: number;
  focus?: string[];
  checkpoints?: string[];
  dialogs?: string[];
  spoken?: { day: string; seconds: number };
  onboarded?: boolean;
  casualHigh?: number;
  mentorNote?: string;
  mentorVoice?: boolean;
  streakCelebrated?: number;
  guidanceVoice?: boolean;
  guidesSeen?: string[];
  /** Day the NanoLingo greeting was last shown. */
  greetedDay?: string;
  rewards?: RewardCollection;
  profile?: { reason: string; dailyMinutes: number; level: string };
};

const KEY = "nanolingo:v1";
export const DEFAULT: Progress = { locale: "mz", xp: 0, streakDays: 0, lastDay: null, words: {}, topicsDone: [], examsPassed: [] };
let cache: Progress | null = null;
const subs = new Set<() => void>();
subscribeAccount(() => { cache = null; subs.forEach((s) => s()); });

function read(): Progress {
  if (cache) return cache;
  try { cache = { ...DEFAULT, ...JSON.parse(localStorage.getItem(accountKey(KEY)) || "{}") }; } catch { cache = DEFAULT; }
  return cache ?? DEFAULT;
}
export function update(fn: (p: Progress) => Progress) {
  cache = fn(read());
  localStorage.setItem(accountKey(KEY), JSON.stringify(cache));
  subs.forEach((s) => s());
}
export const subscribeProgress = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; };
export const replaceProgress = (p: Progress) => update(() => p);
export function useProgress() {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, read, () => DEFAULT);
}

export const today = () => new Date().toISOString().slice(0, 10);

/** Pure rule: how a single answer changes a word's mastery. */
export function applyAnswer(s: WordStat | undefined, ok: boolean, helped: boolean, day = today()): WordStat {
  const cur = s ?? { correct: 0, wrong: 0, streak: 0, status: "yellow" as const };
  if (!ok) return { ...cur, wrong: cur.wrong + 1, streak: 0, status: "red", box: 0, due: day };
  const streak = helped ? 0 : cur.streak + 1;
  // A helped answer keeps the box and comes back tomorrow; a clean one moves up a box.
  const box = helped ? Math.max(cur.box ?? 0, 1) : Math.min((cur.box ?? 0) + 1, SR_INTERVALS.length - 1);
  return { ...cur, correct: cur.correct + 1, streak, status: streak >= 2 ? "green" : "yellow", box, due: addDays(day, helped ? 1 : SR_INTERVALS[box]!) };
}

export function recordAnswer(id: string, ok: boolean, helped = false) {
  update((p) => {
    const d = today();
    let { streakDays, lastDay } = p;
    if (lastDay !== d) {
      const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
      streakDays = lastDay === y ? streakDays + 1 : 1; lastDay = d;
    }
    return { ...p, streakDays, lastDay, xp: p.xp + (ok ? (helped ? 5 : 10) : 0),
      words: { ...p.words, [id]: applyAnswer(p.words[id], ok, helped) } };
  });
}

export const statusOf = (p: Progress, id: string) => p.words[id]?.status;

/** Level n is open when it's level 1, or the previous level's exam was passed. */
export const levelUnlocked = (p: Progress, n: number) => n === 1 || p.examsPassed.includes(n - 1);
export const levelMastery = (p: Progress, n: number) => {
  const ws = levelWords(n);
  return ws.length ? ws.filter((w) => statusOf(p, w.id) === "green").length / ws.length : 0;
};
export const topicUnlocked = (p: Progress, topicId: string) => {
  const lvl = LEVELS.find((l) => l.topics.some((t) => t.id === topicId))!;
  if (!levelUnlocked(p, lvl.n)) return false;
  const i = lvl.topics.findIndex((t) => t.id === topicId);
  return i === 0 || p.topicsDone.includes(lvl.topics[i - 1]!.id);
};
export const PASS_RATE = 0.8;

/** A confirmation round unlocks the next topic only with no misses, help or second tries. */
export const confirmationPassed = (r: { correct: number; total: number; struggledIds: string[] }) =>
  r.total > 0 && r.correct === r.total && r.struggledIds.length === 0;

/** Soft review: hesitant words go to the red queue without blocking the next topic. */
export function scheduleReview(ids: string[]) {
  if (!ids.length) return;
  update((p) => {
    const words = { ...p.words };
    for (const id of ids) words[id] = { ...(words[id] ?? { correct: 0, wrong: 0, streak: 0 }), streak: 0, status: "red", box: 0, due: today() };
    return { ...p, words };
  });
}
/** Review queue: red words first, then any word whose spaced-repetition date has arrived (oldest first). */
export const reviewIds = (p: Progress, day = today()) => Object.entries(p.words)
  .filter(([, s]) => s.status === "red" || (!!s.due && s.due <= day))
  .sort(([, a], [, b]) => (a.status === "red" ? 0 : 1) - (b.status === "red" ? 0 : 1) || (a.due ?? "").localeCompare(b.due ?? ""))
  .map(([id]) => id);

/** Pure rule: tapping the focus marker adds the id, tapping again removes it. */
export const toggleId = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
export const isFocused = (p: Progress, id: string) => (p.focus ?? []).includes(id);
export const toggleFocus = (id: string) => update((p) => ({ ...p, focus: toggleId(p.focus ?? [], id) }));

/** Two assessments per class: "meio" opens after the first half of topics, "final" after all topics. */
export type Checkpoint = "meio" | "final";
export const checkpointTopics = (n: number, part: Checkpoint) => {
  const topics = LEVELS.find((l) => l.n === n)?.topics ?? [];
  return part === "meio" ? topics.slice(0, Math.ceil(topics.length / 2)) : topics;
};
export const checkpointUnlocked = (p: Progress, n: number, part: Checkpoint) =>
  levelUnlocked(p, n) && checkpointTopics(n, part).every((t) => p.topicsDone.includes(t.id));
export const checkpointDone = (p: Progress, n: number, part: Checkpoint) => (p.checkpoints ?? []).includes(`${n}-${part}`);
export const markCheckpoint = (n: number, part: Checkpoint) =>
  update((p) => ({ ...p, xp: p.xp + 30, checkpoints: toggleId((p.checkpoints ?? []).filter((c) => c !== `${n}-${part}`), `${n}-${part}`) }));

export const readProgress = () => read();

/** Finishing a roleplay scenario awards its XP and records it as completed once. */
export const finishDialog = (id: string, xp: number) =>
  update((p) => ({ ...p, xp: p.xp + xp, dialogs: toggleId((p.dialogs ?? []).filter((d) => d !== id), id) }));

/** Pride indicator: seconds spoken out loud today (resets each day). */
export const addSpokenTime = (d: { day: string; seconds: number } | undefined, sec: number, day = today()) =>
  ({ day, seconds: (d?.day === day ? d.seconds : 0) + Math.max(0, sec) });
export const spokenToday = (p: Progress, day = today()) => (p.spoken?.day === day ? p.spoken.seconds : 0);
export const addSpoken = (sec: number) => update((p) => ({ ...p, spoken: addSpokenTime(p.spoken, sec) }));
export const finishOnboarding = (xp: number) => update((p) => ({ ...p, onboarded: true, xp: p.xp + xp }));
