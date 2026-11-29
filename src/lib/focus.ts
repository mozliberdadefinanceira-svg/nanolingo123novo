import { ALL_WORDS, shuffle, type Word } from "./content";
import { getPersonalItems } from "./personal";
import type { Progress } from "./progress";

/** Words the learner pinned as difficult, resolved from the curriculum and personal items. */
export function focusWords(p: Progress): Word[] {
  const pool: Word[] = [...ALL_WORDS, ...getPersonalItems()];
  return (p.focus ?? []).map((id) => pool.find((w) => w.id === id)).filter((w): w is Word => !!w);
}

/** Pure rule: add up to `max` pinned words not already in the list (reinforced frequency). */
export function injectFocus(words: Word[], focus: Word[], max = 3): Word[] {
  const ids = new Set(words.map((w) => w.id));
  return [...words, ...shuffle(focus.filter((w) => !ids.has(w.id))).slice(0, max)];
}

export const resolveWord = (id: string): Word | undefined => [...ALL_WORDS, ...getPersonalItems()].find((w) => w.id === id);
