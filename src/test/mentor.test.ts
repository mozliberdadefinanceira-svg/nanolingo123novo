import { describe, expect, it, vi } from "vitest";
import { ALL_WORDS } from "@/lib/content";
import { bookWords } from "@/lib/mentor";
import { DEFAULT } from "@/lib/progress";
import { accountKey } from "@/lib/local-account";

describe("mentor notebook", () => {
  it("includes practiced and pinned vocabulary without duplicates", () => {
    const learned = ALL_WORDS[15], pinned = ALL_WORDS[20];
    if (!learned || !pinned) throw new Error("Missing curriculum words");
    const words = bookWords({ ...DEFAULT, focus: [learned.id, pinned.id], words: { [learned.id]: { correct: 1, wrong: 0, streak: 1, status: "yellow" } } });
    expect(words.filter((w) => w.id === learned.id)).toHaveLength(1);
    expect(words.some((w) => w.id === pinned.id)).toBe(true);
  });
  it("keeps notes in local progress after reloading", async () => {
    localStorage.clear(); vi.resetModules();
    const progress = await import("@/lib/progress");
    progress.update((p) => ({ ...p, mentorNote: "My name is Ana — apresentar-me" }));
    expect(JSON.parse(localStorage.getItem(accountKey("nanolingo:v1")) ?? "{}").mentorNote).toBe("My name is Ana — apresentar-me");
    vi.resetModules();
    expect((await import("@/lib/progress")).readProgress().mentorNote).toBe("My name is Ana — apresentar-me");
  });
});
describe("mentor voice", () => {
  it("is on by default and silenced when the learner turns it off", async () => {
    const { mentorVoiceOn } = await import("@/lib/mentor");
    expect(mentorVoiceOn(DEFAULT)).toBe(true);
    expect(mentorVoiceOn({ ...DEFAULT, mentorVoice: false })).toBe(false);
  });
});
