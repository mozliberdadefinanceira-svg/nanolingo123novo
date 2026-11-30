import { describe, it, expect } from "vitest";
import { lessonInstruction } from "@/lib/guidance";
import { praiseLine, SILENCE_PAUSE } from "@/lib/handsfree";
import { ptOf, ALL_WORDS } from "@/lib/content";

const word = ALL_WORDS[0];
if (!word) throw new Error("Missing lesson vocabulary");
describe("hands-free tutor script", () => {
  it("teaches the meaning before asking to repeat in English", () => {
    const text = lessonInstruction("sayEn", word, "pt" as never, true).map((p) => p.text).join(" ");
    expect(text.indexOf(ptOf(word, "mz"))).toBeLessThan(text.indexOf("repete comigo em inglês"));
  });
  it("asks what the word means in Portuguese", () => {
    const text = lessonInstruction("sayPt", word, "pt" as never, true).map((p) => p.text).join(" ");
    expect(text).toContain("o que significa");
  });
  it("praises pronunciation after repeating", () => expect(praiseLine("sayEn")).toBe("Muito bem! Você pronunciou corretamente!"));
  it("waits calmly before reopening the mic after silence", () => expect(SILENCE_PAUSE).toBeGreaterThanOrEqual(1000));
});
describe("tutor speech stays short", () => {
  it("models English before meaning and again after the repetition prompt", () => {
    const parts = lessonInstruction("sayEn", word, "mz", true);
    expect(parts.map((part) => part.lang)).toEqual(["en-US", "pt-PT", "pt-PT", "pt-PT", "en-US"]);
    expect(parts[0]?.text).toBe(word.en);
    expect(parts[4]?.text).toBe(word.en);
    expect(lessonInstruction("sayPt", word, "pt" as never, true).every((part) => part.lang === "pt-PT")).toBe(true);
  });
});
