import { describe, expect, it } from "vitest";
import { applyAnswer, confirmationPassed, levelUnlocked, DEFAULT } from "@/lib/progress";
import { isMatch } from "@/lib/speech";

describe("mastery rules", () => {
  it("a wrong answer sends the word to the red queue", () => {
    expect(applyAnswer({ correct: 3, wrong: 0, streak: 3, status: "green" }, false, false).status).toBe("red");
  });
  it("two unaided correct answers in a row make a word mastered", () => {
    expect(applyAnswer(applyAnswer(undefined, true, false), true, false).status).toBe("green");
  });
  it("answers given with help never count as mastered", () => {
    expect(applyAnswer({ correct: 5, wrong: 0, streak: 1, status: "yellow" }, true, true).status).toBe("yellow");
  });
  it("level 2 stays locked until the level 1 exam is passed", () => {
    expect(levelUnlocked(DEFAULT, 2)).toBe(false);
    expect(levelUnlocked({ ...DEFAULT, examsPassed: [1] }, 2)).toBe(true);
  });
  it("voice matching ignores accents and case", () => {
    expect(isMatch(["ate amanha"], ["Até amanhã"])).toBe(true);
    expect(isMatch(["boa tarde"], ["Bom dia"])).toBe(false);
  });
  it("unlocks after confirmation only with 100% and no hesitation", () => {
    expect(confirmationPassed({ correct: 4, total: 4, struggledIds: [] })).toBe(true);
    expect(confirmationPassed({ correct: 3, total: 4, struggledIds: [] })).toBe(false);
    expect(confirmationPassed({ correct: 4, total: 4, struggledIds: ["hello"] })).toBe(false);
  });
});
