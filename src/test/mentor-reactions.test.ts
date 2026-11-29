import { describe, expect, it } from "vitest";
import { mentorEmotion } from "@/lib/mentor-reactions";
describe("affective mentor states", () => {
  it("celebrates first-try success", () => { expect(mentorEmotion(true, true, 1)).toBe("first"); });
  it("celebrates consecutive success more expressively", () => { expect(mentorEmotion(true, true, 3)).toBe("combo"); });
  it("supports mistakes without treating them as wins", () => { expect(mentorEmotion(false, false, 0)).toBe("support"); });
  it("celebrates recovery rather than claiming a first-try success", () => { expect(mentorEmotion(true, false, 1)).toBe("success"); });
});