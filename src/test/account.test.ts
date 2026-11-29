import { describe, expect, it } from "vitest";
import { COUNTRIES, authPassword, countryOf, limitNationalPhone, maxPhoneDigits, mergeProgress, phoneDigits, phoneLogin, validPhone } from "@/lib/account";
import { DEFAULT } from "@/lib/progress";

describe("account", () => {
  it("adds the country code to a local number and keeps international ones", () => {
    expect(phoneDigits("084 123 4567", "258")).toBe("258841234567");
    expect(phoneDigits("+55 11 91234-5678", "258")).toBe("5511912345678");
    expect(phoneLogin("841234567", "258")).toBe("258841234567@telefone.nanolingo.app");
  });
  it("limits Moçambique to exactly 9 local digits", () => {
    const mz = countryOf("MZ");
    expect(maxPhoneDigits(mz)).toBe(9);
    expect(limitNationalPhone("84 123 4567 999", mz)).toBe("841234567");
    expect(validPhone("841234567", mz)).toBe(true);
    expect(validPhone("8412345678", mz)).toBe(false);
  });
  it("enforces the selected country's maximum when typing or pasting", () => {
    for (const country of COUNTRIES) {
      const max = maxPhoneDigits(country);
      expect(limitNationalPhone("9".repeat(max + 5), country)).toHaveLength(max);
      expect(validPhone("9".repeat(max + 1), country)).toBe(false);
    }
  });
  it("removes a pasted country prefix before applying the national limit", () => {
    expect(limitNationalPhone("+258 84 123 4567", countryOf("MZ"))).toBe("841234567");
    expect(limitNationalPhone("00258 84 123 4567", countryOf("MZ"))).toBe("841234567");
  });
  it("does not mistake a Brazilian local DDD 55 for the country prefix", () => {
    expect(limitNationalPhone("559123456789", countryOf("BR"))).toBe("55912345678");
  });
  it("accepts any password, even one character", () => {
    expect(authPassword("a").length).toBeGreaterThanOrEqual(6);
  });
  it("keeps what was learned on either device", () => {
    const local = { ...DEFAULT, xp: 50, topicsDone: ["a"], words: { w1: { correct: 3, wrong: 0, streak: 3, status: "green" as const } } };
    const remote = { ...DEFAULT, xp: 120, topicsDone: ["b"], words: { w1: { correct: 1, wrong: 0, streak: 1, status: "yellow" as const }, w2: { correct: 1, wrong: 1, streak: 0, status: "red" as const } } };
    const m = mergeProgress(local, remote);
    expect(m.xp).toBe(120);
    expect(m.topicsDone.sort()).toEqual(["a", "b"]);
    expect(m.words["w1"]?.status).toBe("green");
    expect(m.words["w2"]?.status).toBe("red");
  });
});
