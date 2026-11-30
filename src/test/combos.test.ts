import { describe, it, expect } from "vitest";
import { LEVELS, ALL_WORDS } from "@/lib/content";
import { lessonSteps } from "@/components/Session";

const topic = (id: string) => LEVELS.flatMap((l) => l.topics).find((t) => t.id === id)!;

describe("connected phrases", () => {
  it("Tema 1.1 joins Hello and How are you? into one sentence", () => {
    expect(topic("1.1").combos?.map((w) => w.en)).toContain("Hello, how are you?");
  });
  it("Tema 1.2 reuses How are you? from Tema 1.1 with Good morning", () => {
    const en = topic("1.2").combos?.map((w) => w.en) ?? [];
    expect(en).toContain("Good morning, how are you?");
    expect(en).toContain("Good morning! I'm good, thanks!");
  });
  it("combined phrases come after every single word and are practised both ways", () => {
    const t = topic("1.1");
    const steps = lessonSteps(t.words, t.combos);
    const firstCombo = steps.findIndex((s) => s.word.combo);
    expect(firstCombo).toBe(t.words.length * 4);
    expect(steps.filter((s) => s.word.combo)).toHaveLength((t.combos?.length ?? 0) * 2);
  });
  it("combined phrases never enter the tracked vocabulary", () => {
    expect(ALL_WORDS.some((w) => w.combo)).toBe(false);
  });
});
