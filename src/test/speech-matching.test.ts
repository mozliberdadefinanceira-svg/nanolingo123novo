import { describe, expect, it, vi } from "vitest";
import { combineAlternatives, isMatch, matchKind, normalize, phoneticKey } from "@/lib/speech";

describe("short spoken answers", () => {
  it.each([
    ["a bed", "bed"], ["an bed", "bed"], ["the key", "key"],
    ["a cama", "cama"], ["o celular", "celular"], ["um telemóvel", "telemóvel"],
    ["uma chave", "chave"], ["a água", "água"],
  ])("ignores the initial article in %s", (heard, answer) => {
    expect(matchKind([heard], [answer])).toBe("exact");
    expect(isMatch([heard], [answer])).toBe(true);
  });

  it.each([
    ["bad", "bed"], ["ki", "key"], ["kee", "key"], ["calma", "cama"],
    ["chama", "cama"], ["xave", "chave"], ["chavi", "chave"],
    ["sell phone", "cell phone"], ["uóder", "water"], ["uma xave", "chave"],
  ])("accepts the known transcription %s for %s", (heard, answer) => {
    expect(matchKind([heard], [answer])).toBe("exact");
    expect(isMatch([heard], [answer])).toBe(true);
  });

  it.each([["bedi", "bed"], ["cupi", "cup"], ["kup", "cup"], ["kat", "cat"], ["sinema", "cinema"], ["coffe", "coffee"]])(
    "accepts the Portuguese-accented %s for %s", (heard, answer) => {
      expect(matchKind([heard], [answer])).toBe("exact");
      expect(isMatch([heard], [answer])).toBe(true);
    },
  );

  it("accepts a one-edit short answer as correct", () => {
    expect(matchKind(["hellon"], ["hello"])).toBe("exact");
  });

  it("asks for confirmation for unlisted one-edit short answers", () => {
    expect(matchKind(["ke"], ["key"])).toBe("close");
    expect(matchKind(["cat"], ["car"])).toBe("close");
  });

  it.each([["good morning", "bed"], ["hello", "key"], ["cama", "bed"], ["bed", "cama"], ["keyboard", "key"], ["bedding", "bed"]])(
    "does not accept the unrelated answer %s for %s", (heard, answer) => {
      expect(matchKind([heard], [answer])).not.toBe("exact");
      expect(isMatch([heard], [answer])).toBe(false);
    },
  );

  it("keeps ordinary normalization and standalone articles intact", () => {
    expect(normalize("A Água!")).toBe("a agua");
    expect(normalize("A Água!", { ignoreArticles: true })).toBe("agua");
    expect(normalize("a", { ignoreArticles: true })).toBe("a");
    expect(matchKind([""], ["bed"])).toBe("wrong");
  });
});
describe("cedilla", () => {
  it.each([["abrasso", "abraço"], ["corassao", "coração"], ["masa", "maçã"]])(
    "treats ç as s: %s matches %s", (heard, answer) => {
      expect(phoneticKey(heard)).toBe(phoneticKey(answer));
      expect(matchKind([heard], [answer])).toBe("exact");
    },
  );
  it("still rejects unrelated words", () => {
    expect(matchKind(["cabeça"], ["coração"])).not.toBe("exact");
  });
});

describe("continuous listening alternatives", () => {
  it("joins pauses into one sentence instead of cutting at the first pause", () => {
    expect(combineAlternatives([["good morning", "good mourning"], ["my name is Ana"]])[0]).toBe("good morning my name is Ana");
    expect(combineAlternatives([["good morning", "good mourning"], ["my name is Ana"]])).toContain("good mourning my name is Ana");
  });
  it("returns nothing when nothing was heard", () => { expect(combineAlternatives([])).toEqual([]); });
});

describe("listening without internet", () => {
  it("reports offline instead of pretending it heard nothing", async () => {
    const { listen } = await import("@/lib/speech");
    vi.stubGlobal("SpeechRecognition", class {});
    const spy = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    let err = "";
    expect(await listen("en-US", { onError: (e) => { err = e; } }).promise).toEqual([]);
    expect(err).toBe("offline");
    spy.mockRestore();
    vi.unstubAllGlobals();
  });
});

describe("short word key", () => {
  it.each(["ki", "kee", "kay", "qui", "Key."])("accepts %s for key", (h) => {
    expect(matchKind([h], ["key"])).toBe("exact");
  });
});
