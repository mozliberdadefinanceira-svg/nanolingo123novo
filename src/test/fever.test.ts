import { describe, expect, it } from "vitest";
import { feverMultiplier, feverPoints, isFever } from "@/lib/fever";
describe("fever rush", () => {
  it("multiplier steps 1x, 2x, 3x, 5x", () => {
    expect([0, 2, 3, 5, 6, 9, 10, 30].map(feverMultiplier)).toEqual([1, 1, 2, 2, 3, 3, 5, 5]);
  });
  it("third hit in a row already scores double", () => {
    expect(feverPoints(0)).toBe(10);
    expect(feverPoints(2)).toBe(20);
    expect(feverPoints(9)).toBe(50);
  });
  it("fever mode starts at combo 10", () => {
    expect(isFever(9)).toBe(false);
    expect(isFever(10)).toBe(true);
  });
});

import { feverCardSeconds } from "@/lib/fever";
describe("fever difficulty curve", () => {
  it("gives 8 seconds on the first 5 cards, then 5", () => {
    expect(feverCardSeconds(0)).toBe(8);
    expect(feverCardSeconds(4)).toBe(8);
    expect(feverCardSeconds(5)).toBe(5);
  });
});
