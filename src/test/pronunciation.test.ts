import { describe, expect, it } from "vitest";
import { pronunciationGuide, pronunciationTokens } from "@/lib/pronunciation";
import { isMatch } from "@/lib/speech";

describe("pronunciation support", () => {
  it("shows friendly Portuguese guides with pauses between words", () => {
    expect(pronunciationGuide("Hello")).toBe("Hélou");
    expect(pronunciationGuide("Nice to meet you")).toBe("Náis · tu · mít · iu");
  });

  it("never writes the English H sound as R", () => {
    expect(pronunciationGuide("hi")).toBe("Hái");
    for (const w of ["hello","hi","help","here","home","hospital","hot","house","how","have","had"])
      expect(pronunciationGuide(w).toLowerCase().startsWith("h")).toBe(true);
    expect(pronunciationGuide("right")).toBe("ráit");
  });

  it("keeps one visual guide aligned with each spoken word", () => {
    expect(pronunciationTokens("Good morning")).toEqual([
      { text: "Good", guide: "gúd" },
      { text: "morning", guide: "mór-ning" },
    ]);
  });

  it("is more tolerant of difficult English sounds only while teaching", () => {
    expect(isMatch(["hed"], ["red"], { teaching: true })).toBe(true);
    expect(isMatch(["hed"], ["red"])).toBe(false);
    expect(isMatch(["completely different"], ["red"], { teaching: true })).toBe(false);
  });
});
