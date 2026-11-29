import { describe, it, expect } from "vitest";
import { lessonInstruction } from "@/lib/guidance";
import { praiseLine, SILENCE_PAUSE } from "@/lib/handsfree";
import { ptOf, ALL_WORDS } from "@/lib/content";

const word = ALL_WORDS[0]!;
describe("hands-free tutor script", () => {
  it("teaches the meaning before asking to repeat in English", () => {
    const text = lessonInstruction("sayEn", word, "pt" as never, true).map((p) => p.text).join(" ");
    expect(text.indexOf(ptOf(word, "pt" as never))).toBeLessThan(text.indexOf("repete em inglês"));
  });
  it("asks what the word means in Portuguese", () => {
    const text = lessonInstruction("sayPt", word, "pt" as never, true).map((p) => p.text).join(" ");
    expect(text).toContain("o que significa");
  });
  it("praises pronunciation after repeating", () => expect(praiseLine("sayEn")).toBe("Muito bem! Você pronunciou corretamente!"));
  it("waits calmly before reopening the mic after silence", () => expect(SILENCE_PAUSE).toBeGreaterThanOrEqual(1000));
});
describe("tutor speech stays short", () => {
  it("teaches a new word in at most two utterances", () => {
    expect(lessonInstruction("sayEn", word, "pt" as never, true).length).toBeLessThanOrEqual(2);
    expect(lessonInstruction("sayPt", word, "pt" as never, true)).toHaveLength(1);
  });
});
