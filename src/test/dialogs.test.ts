import { describe, expect, it } from "vitest";
import { SCENARIOS, judgeTurn, dialogXp } from "@/lib/dialogs";

const coffee = SCENARIOS[0]!;
describe("roleplay dialogs", () => {
  it("has the four requested scenarios", () => {
    expect(SCENARIOS.map((s) => s.id)).toEqual(["coffee", "hotel", "airport", "directions"]);
  });
  it("accepts any suggested reply, ignoring case and punctuation", () => {
    expect(judgeTurn(["a coffee please"], coffee.turns[0]!).kind).toBe("exact");
    expect(judgeTurn(["Can I get a latte"], coffee.turns[0]!).kind).toBe("exact");
  });
  it("rejects an unrelated answer", () => {
    expect(judgeTurn(["good night my friend"], coffee.turns[3]!).kind).toBe("wrong");
  });
  it("gives 10 XP per turn, 5 when helped, plus 20 for finishing", () => {
    expect(dialogXp([{ helped: false }, { helped: true }])).toBe(35);
  });
});
