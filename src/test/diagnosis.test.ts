import { describe, expect, it } from "vitest";
import { diagnose, pronunciationTips, syllables } from "@/lib/diagnosis";

describe("phonetic diagnosis", () => {
  it("splits words into syllables", () => {
    expect(syllables("hello")).toEqual(["hel", "lo"]);
    expect(syllables("bed")).toEqual(["bed"]);
    expect(syllables("name")).toEqual(["name"]);
  });
  it("marks the slipped syllable in red and the rest in green", () => {
    const d = diagnose("hello", "yellow");
    expect(d.words[0]!.chunks.map((c) => c.ok)).toEqual([false, true]);
  });
  it("marks an exact word fully green", () => {
    expect(diagnose("good morning", "good morning").words.every((w) => w.ok)).toBe(true);
  });
  it("warns about the extra final i on mute consonants", () => {
    expect(pronunciationTips("bed", "bedi")[0]).toMatch(/Sem “i” no fim/);
  });
  it("explains the th tongue position", () => {
    expect(pronunciationTips("thank you", "tank you").join(" ")).toMatch(/entre os dentes/);
  });
  it("gives no English tips for Portuguese answers", () => {
    expect(diagnose("obrigado", "obrigada", false).tips).toEqual([]);
  });
});
