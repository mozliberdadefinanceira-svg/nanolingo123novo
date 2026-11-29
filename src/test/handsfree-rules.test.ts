import { describe, expect, it } from "vitest";
import { AUTO_MIC_DELAY, silenceAction, shouldRevealAfterMiss } from "@/lib/handsfree";

describe("hands-free rules", () => {
  it("waits between 300 and 400ms before opening the mic", () => {
    expect(AUTO_MIC_DELAY).toBeGreaterThanOrEqual(300);
    expect(AUTO_MIC_DELAY).toBeLessThanOrEqual(400);
  });
  it("retries silence instead of switching to manual", () => {
    expect(silenceAction(1, false, "no-speech")).toBe("retry");
    expect(silenceAction(2, false, "network")).toBe("retry");
  });
  it("moves an exercise on after repeated silence", () => expect(silenceAction(3, false, "no-speech")).toBe("advance"));
  it("re-teaches a teaching step after repeated silence", () => expect(silenceAction(3, true, "no-speech")).toBe("reteach"));
  it("only a denied microphone needs manual control", () => expect(silenceAction(1, false, "not-allowed")).toBe("manual"));
  it("reveals the answer after two automatic misses in exercises", () => {
    expect(shouldRevealAfterMiss(1, false)).toBe(false);
    expect(shouldRevealAfterMiss(2, false)).toBe(true);
    expect(shouldRevealAfterMiss(5, true)).toBe(false);
  });
});
