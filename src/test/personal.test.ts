import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_PERSONAL_ITEMS, clearCustomPersonalItems, dailyPersonalItems,
  localDay, translateObjectName, createPersonalItem,
} from "@/lib/personal";
import { enAnswers, ptAnswers } from "@/lib/content";
import { matchKind } from "@/lib/speech";
import { accountKey } from "@/lib/local-account";

beforeEach(() => {
  localStorage.clear();
  clearCustomPersonalItems();
});

describe("personal objects", () => {
  it.each([
    ["personal-bed", "bad", "calma"], ["personal-key", "ki", "xave"],
    ["personal-phone", "sell phone", "selular"], ["personal-water", "uóder", "água"],
  ])("accepts both languages separately for %s", (id, en, pt) => {
    const item = DEFAULT_PERSONAL_ITEMS.find((value) => value.id === id);
    if (!item) throw new Error(`Missing item ${id}`);
    expect(matchKind([en], enAnswers(item))).toBe("exact");
    expect(matchKind([pt], ptAnswers(item))).toBe("exact");
    expect(matchKind([item.en], ptAnswers(item))).not.toBe("exact");
    expect(matchKind([item.pt], enAnswers(item))).not.toBe("exact");
  });

  it("adds recognition variants to newly registered objects", () => {
    const item = createPersonalItem("Cama", "Bed");
    expect(item.alt).toContain("calma");
    expect(item.altEn).toContain("bad");
    expect(matchKind(["a bad"], enAnswers(item))).toBe("exact");
  });

  it("uses a matching emoji when an object is saved without a photo", () => {
    const item = createPersonalItem("Mochila", "Backpack");
    expect(item.image).toBeUndefined();
    expect(item.emoji).toBe("🎒");
    expect(createPersonalItem("Coisa", "Gadget").emoji).toBe("📦");
  });

  it("upgrades objects previously saved without alternatives", async () => {
    localStorage.setItem(accountKey("nanolingo:personal:v1"), JSON.stringify([{ id: "old-key", pt: "Chave", en: "Key" }]));
    vi.resetModules();
    const { getPersonalItems } = await import("@/lib/personal");
    const item = getPersonalItems().find((value) => value.id === "old-key");
    if (!item) throw new Error("Saved object not loaded");
    expect(item.altEn).toContain("ki");
    expect(item.alt).toContain("xave");
  });
  it("starts with the four requested practical objects", () => {
    expect(DEFAULT_PERSONAL_ITEMS.map((item) => [item.en, item.pt])).toEqual([
      ["Cell phone", "Telemóvel"], ["Water", "Água"], ["Key", "Chave"], ["Bed", "Cama"],
    ]);
    expect(DEFAULT_PERSONAL_ITEMS[0]?.br).toBe("Celular");
  });

  it("suggests American English offline for Mozambican and Brazilian names", () => {
    expect(translateObjectName("telemóvel")).toBe("Cell phone");
    expect(translateObjectName("Celular")).toBe("Cell phone");
    expect(translateObjectName("água")).toBe("Water");
    expect(translateObjectName("objeto sem tradução conhecida")).toBeNull();
  });

  it("keeps the same one-to-two-object warm-up throughout the local day", () => {
    const day = localDay(new Date(2026, 10, 26));
    const first = dailyPersonalItems(DEFAULT_PERSONAL_ITEMS, day);
    expect(first).toHaveLength(2);
    expect(dailyPersonalItems(DEFAULT_PERSONAL_ITEMS, day)).toEqual(first);
  });
});
