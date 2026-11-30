import { describe, expect, it } from "vitest";
import { guideSeen, guidanceVoiceOn, lessonInstruction } from "@/lib/guidance";

describe("first visit and permanent lesson guidance", () => {
  it("records a presentation once without changing earlier visits", () => {
    const seen = ["page:/missao"];
    expect(guideSeen(seen, "page:/coisas")).toEqual(["page:/missao", "page:/coisas"]);
    expect(guideSeen(seen, "page:/missao")).toEqual(["page:/missao"]);
    expect(seen).toEqual(["page:/missao"]);
  });
  it("keeps instructions on by default and honours an explicit mute", () => {
    expect(guidanceVoiceOn({})).toBe(true);
    expect(guidanceVoiceOn({ guidanceVoice: false })).toBe(false);
  });
  it.each([["mz", "pt-PT", "Telemóvel"], ["br", "pt-BR", "Celular"]] as const)("never includes English audio in sayPt for %s", (locale, lang, translation) => {
    const audio = lessonInstruction("sayPt", { id: "phone", en: "Cell phone", pt: "Telemóvel", br: "Celular" }, locale);
    expect(audio.map((part) => part.text).join(" ")).toBe(`Muito bem! Em português significa: ${translation} Agora toca no microfone e diz em português.`);
    expect(audio.every((part) => part.lang === lang)).toBe(true);
  });
  it("does not reveal the Portuguese answer during a listening test", () => {
    const parts = lessonInstruction("listen", { id: "phone", en: "Cell phone", pt: "Telemóvel" }, "mz");
    expect(parts.map((part) => part.lang)).toEqual(["pt-PT", "en-US", "pt-PT"]);
    expect(parts.some((part) => part.text.includes("Telemóvel"))).toBe(false);
  });
});