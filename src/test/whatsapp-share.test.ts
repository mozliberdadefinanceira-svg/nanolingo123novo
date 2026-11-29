import { describe, expect, it } from "vitest";
import { progressShareMessage, whatsappShareLink } from "@/lib/whatsapp-share";

describe("WhatsApp progress sharing", () => {
  it("shares the learner's streak and accumulated XP without changing rewards", () => {
    const message = progressShareMessage({ streakDays: 7, xp: 1250, code: "AB12CD34" });
    expect(message).toContain("7 dias de ofensiva");
    expect(message).toContain("1250 XP");
  });
  it("uses a public invitation with the learner's referral code, never the preview origin", () => {
    const message = progressShareMessage({ streakDays: 1, xp: 10, code: "AB12CD34" });
    expect(message).toContain("https://nanolingo.lovable.app/auth?ref=AB12CD34");
    expect(message).toContain("1 dia de ofensiva");
  });
  it("preserves the achievement, reference link and accents through WhatsApp URL encoding", () => {
    const message = progressShareMessage({ streakDays: 3, xp: 80, code: "XYZ789", achievement: "Lição concluída" });
    const url = new URL(whatsappShareLink(message));
    expect(url.origin).toBe("https://wa.me");
    expect(url.searchParams.get("text")).toBe(message);
    expect(message).toContain("Lição concluída");
    expect(message).toContain("ref=XYZ789");
  });
});