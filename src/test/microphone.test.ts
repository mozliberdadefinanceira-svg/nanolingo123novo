import { describe, expect, it } from "vitest";
import { acquireMicrophone } from "@/lib/microphone";
describe("exclusive microphone lease", () => {
  it("does not let a capsule recorder share a recognition microphone", () => {
    const release = acquireMicrophone();
    expect(release).not.toBeNull();
    expect(acquireMicrophone()).toBeNull();
    release?.();
    const next = acquireMicrophone();
    expect(next).not.toBeNull();
    release?.();
    expect(acquireMicrophone()).toBeNull();
    next?.();
  });
});