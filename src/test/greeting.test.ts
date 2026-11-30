import { describe, expect, it } from "vitest";
import { greetingKind, greetingProgress, greetingText } from "@/lib/greeting";

const day = "2026-11-29";
describe("NanoLingo greeting", () => {
  it("welcomes a brand-new learner", () => expect(greetingKind({ lastDay: null, xp: 0 }, day)).toBe("first"));
  it("greets a returning learner daily", () => expect(greetingKind({ lastDay: "2026-11-28", xp: 40 }, day)).toBe("daily"));
  it("encourages after 3+ days away", () => expect(greetingKind({ lastDay: "2026-11-25", xp: 40 }, day)).toBe("away"));
  it("shows only once per day", () => expect(greetingKind({ lastDay: "2026-11-25", greetedDay: day, xp: 40 }, day)).toBeNull());
  it("daily text says welcome back", () => expect(greetingText("daily", { streakDays: 0, spokenMinutes: 0, review: 0 })).toContain("Que bom te ver de volta"));
  it("keeps personal progress visible without changing the recorded welcome", () => {
    const info = { streakDays: 4, spokenMinutes: 2, review: 3 };
    expect(greetingProgress("daily", info)).toBe("Hoje já falaste 2 minutos · 4 dias seguidos · 3 palavras para rever");
    expect(greetingText("daily", info)).toBe(greetingText("daily", { streakDays: 0, spokenMinutes: 0, review: 0 }));
  });
});
