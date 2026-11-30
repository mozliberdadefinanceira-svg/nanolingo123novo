import { describe, it, expect } from "vitest";
import { isClassOneWord, lessonInstruction } from "@/lib/guidance";
import { praiseLine, SILENCE_PAUSE } from "@/lib/handsfree";
import { ptOf, ALL_WORDS, LEVELS } from "@/lib/content";

const word = ALL_WORDS.find((w) => !w.note && !isClassOneWord(w));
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

describe("topic 1.1 greetings teach like a teacher", () => {
  const topic = LEVELS[0]?.topics[0];
  it("follows a connected conversation order", () =>
    expect(topic?.words.map((w) => w.en)).toEqual(["Hi", "Hello", "How are you?", "I'm good, thanks!", "See you later", "Goodbye"]));
  it("sayEn is brief and ends with the English word right before the mic", () => {
    const hi = topic?.words.find((w) => w.en === "Hi");
    if (!hi) throw new Error("Missing Hi");
    const parts = lessonInstruction("sayEn", hi, "mz", true);
    expect(parts.map((p) => p.text)).toEqual(["Hi", "Significa", "Oi", "Repete comigo em inglês:", "Hi"]);
    expect(parts.at(-1)?.lang).toBe("en-US");
  });
  it("sayPt asks the meaning directly", () => {
    const hi = topic?.words.find((w) => w.en === "Hi");
    if (!hi) throw new Error("Missing Hi");
    expect(lessonInstruction("sayPt", hi, "mz", true).map((p) => p.text)).toEqual(["Hi", "E o que significa em português?"]);
  });
  it("ends with a practical homework mission", () => expect(topic?.homework).toContain("TPC"));
});
