import { describe, expect, it } from "vitest";
import { explanations } from "@/lib/explain";
import { applyAnswer, reviewIds, DEFAULT } from "@/lib/progress";

describe("spaced repetition", () => {
  const d = "2026-11-27";
  it("a wrong answer is due today", () => {
    expect(applyAnswer(undefined, false, false, d).due).toBe(d);
  });
  it("clean answers push the next review to 1, 3 then 7 days", () => {
    const a = applyAnswer(undefined, true, false, d);
    const b = applyAnswer(a, true, false, d);
    const c = applyAnswer(b, true, false, d);
    expect([a.due, b.due, c.due]).toEqual(["2026-11-28", "2026-11-30", "2026-12-04"]);
  });
  it("a helped answer comes back tomorrow", () => {
    expect(applyAnswer(undefined, true, true, d).due).toBe("2026-11-28");
  });
  it("review lists red words first, then words that are due", () => {
    const p = { ...DEFAULT, words: {
      due: { correct: 2, wrong: 0, streak: 2, status: "green" as const, due: "2026-11-20" },
      later: { correct: 2, wrong: 0, streak: 2, status: "green" as const, due: "2026-12-20" },
      red: { correct: 0, wrong: 1, streak: 0, status: "red" as const, due: d },
    } };
    expect(reviewIds(p, d)).toEqual(["red", "due"]);
  });
});

describe("explanations", () => {
  it("explains contractions and the -ed past", () => {
    expect(explanations("I'm tired").join(" ")).toMatch(/I am/);
    expect(explanations("I worked late").join(" ")).toMatch(/passado/);
  });
  it("points out a missing short word", () => {
    expect(explanations("Where is the bus", "where bus")[0]).toMatch(/Faltou: “is the”/);
  });
});
