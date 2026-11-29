import { describe, expect, it } from "vitest";
import { matchPoints, replaceMatchedPair } from "@/lib/match";
describe("match madness", () => {
  it("replaces a matched word with the same new pair in both columns without mutating the deck", () => {
    const left = ["hello", "coffee"], right = ["coffee", "hello"];
    const replacement = replaceMatchedPair(left, right, 0, 1, "water");
    expect(replacement).toEqual({ left: ["water", "coffee"], right: ["coffee", "water"] });
    expect(left).toEqual(["hello", "coffee"]);
    expect(replaceMatchedPair(left, right, 0, 1, "water")).toEqual(replacement);
  });
  it("first slow pair scores base 10", () => expect(matchPoints(0, 5000)).toBe(10));
  it("combo adds 2 per step, capped at 20", () => {
    expect(matchPoints(3, 5000)).toBe(16);
    expect(matchPoints(50, 5000)).toBe(30);
  });
  it("fast pair within 2s adds 5", () => expect(matchPoints(0, 1500)).toBe(15));
});
