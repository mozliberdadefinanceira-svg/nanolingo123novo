import { describe, expect, it } from "vitest";
import { comboMilestone } from "@/lib/warmth";
import { addSpokenTime, spokenToday, DEFAULT } from "@/lib/progress";
describe("speaking combo", () => {
  it("celebrates at 3x and 5x, then every 5", () => {
    expect([2, 3, 4, 5, 6, 10].map(comboMilestone)).toEqual([false, true, false, true, false, true]);
  });
});
describe("spoken time today", () => {
  it("adds seconds on the same day", () => expect(addSpokenTime({ day: "2026-11-27", seconds: 10 }, 5, "2026-11-27").seconds).toBe(15));
  it("resets on a new day", () => expect(addSpokenTime({ day: "2026-11-26", seconds: 40 }, 5, "2026-11-27").seconds).toBe(5));
  it("reads 0 for another day", () => expect(spokenToday({ ...DEFAULT, spoken: { day: "2026-11-26", seconds: 9 } }, "2026-11-27")).toBe(0));
});
