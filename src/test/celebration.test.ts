import { describe, it, expect } from "vitest";
import { streakPitch } from "@/lib/celebration";
describe("streak sound", () => {
  it("rises with each correct answer in a row and caps at one octave", () => {
    expect(streakPitch(2)).toBeGreaterThan(streakPitch(1));
    expect(streakPitch(30)).toBeCloseTo(1046, 0);
  });
});
