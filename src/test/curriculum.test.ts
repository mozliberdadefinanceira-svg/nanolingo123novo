import { describe, expect, it } from "vitest";
import { ALL_WORDS, LEVELS, levelWords, topicLabel } from "@/lib/content";
import { DEFAULT, levelUnlocked } from "@/lib/progress";

describe("complete learning path", () => {
  it("has real content in every one of the 60 lessons", () => {
    expect(LEVELS).toHaveLength(10);
    expect(LEVELS.flatMap((level) => level.topics)).toHaveLength(60);
    for (const level of LEVELS) {
      expect(level.goal.length).toBeGreaterThan(20);
      expect(level.topics).toHaveLength(6);
      for (const topic of level.topics) {
        expect(topic.words).toHaveLength(6);
        for (const word of topic.words) {
          expect(word.en.trim().length).toBeGreaterThan(0);
          expect(word.pt.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("keeps every saved-progress word id unique", () => {
    const ids = ALL_WORDS.map((word) => word.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(levelWords(1)).toHaveLength(36);
    expect(levelWords(10)).toHaveLength(36);
  });

  it("progresses from survival English to reduced speech in films", () => {
    expect(levelWords(2).some((word) => word.en === "Call an ambulance")).toBe(true);
    expect(levelWords(9).some((word) => word.en === "I am gonna leave")).toBe(true);
    expect(levelWords(10).some((word) => word.en === "Now I can follow the conversation")).toBe(true);
  });

  it("names themes without exposing dry numeric substep ids", () => {
    expect(topicLabel(LEVELS[0]!.topics[0]!)).toBe("Tema 1: Cumprimentar alguém");
    expect(topicLabel(LEVELS[0]!.topics[0]!)).not.toContain("1.1");
  });

  it("keeps the final module locked until the ninth exam is passed", () => {
    expect(levelUnlocked(DEFAULT, 10)).toBe(false);
    expect(levelUnlocked({ ...DEFAULT, examsPassed: [9] }, 10)).toBe(true);
  });
});

import { EASY_SENTENCES, builderSentences } from "@/lib/content";
describe("sentence builder curve", () => {
  it("starts with 3 simple level-1 sentences", () => {
    const list = builderSentences();
    expect(list).toHaveLength(4);
    expect(EASY_SENTENCES).toContain("Nice to meet you");
    list.slice(0, 3).forEach((s) => expect(EASY_SENTENCES).toContain(s));
  });
});
