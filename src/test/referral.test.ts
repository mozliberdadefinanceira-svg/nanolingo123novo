import { describe, expect, it } from "vitest";
import { cleanCode, displayContact, inviteLink } from "@/lib/referral";

describe("referral rules", () => {
  it("normalises codes from links", () => expect(cleanCode(" ab12-cd34 ")).toBe("AB12CD34"));
  it("builds the sign-up link", () => expect(inviteLink("https://x.app", "AB12CD34")).toBe("https://x.app/auth?ref=AB12CD34"));
  it("shows phone invitees as phone numbers", () => expect(displayContact("258841234567@telefone.nanolingo.app", "phone")).toBe("+258841234567"));
  it("shows email invitees as email", () => expect(displayContact("a@b.com", "email")).toBe("a@b.com"));
});
