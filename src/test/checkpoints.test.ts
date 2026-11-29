import { describe, expect, it } from "vitest";
import { DEFAULT, checkpointUnlocked, toggleId } from "@/lib/progress";
import { injectFocus } from "@/lib/focus";
import { LEVELS } from "@/lib/content";

describe("assessments and focus marker", () => {
  const ids = LEVELS[0]!.topics.map((t) => t.id);
  it("mid assessment opens after the first half of topics, final after all", () => {
    const half = { ...DEFAULT, topicsDone: ids.slice(0, Math.ceil(ids.length / 2)) };
    expect(checkpointUnlocked(DEFAULT, 1, "meio")).toBe(false);
    expect(checkpointUnlocked(half, 1, "meio")).toBe(true);
    expect(checkpointUnlocked(half, 1, "final")).toBe(false);
    expect(checkpointUnlocked({ ...DEFAULT, topicsDone: ids }, 1, "final")).toBe(true);
  });
  it("tapping the marker twice removes the word", () => {
    expect(toggleId(toggleId([], "hello"), "hello")).toEqual([]);
    expect(toggleId([], "hello")).toEqual(["hello"]);
  });
  it("pinned words are injected into practice without duplicates", () => {
    const w = LEVELS[0]!.topics[0]!.words;
    const out = injectFocus([w[0]!], [w[0]!, w[1]!], 3);
    expect(out.map((x) => x.id)).toEqual([w[0]!.id, w[1]!.id]);
  });
});
