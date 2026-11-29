import { describe, expect, it, vi } from "vitest";
import { acquireMicrophone, microphoneBusy } from "@/lib/microphone";
describe("microphone lease", () => {
  it("a new request always gets the microphone and stops the previous owner", () => {
    const stopOld = vi.fn();
    const release = acquireMicrophone(stopOld);
    const next = acquireMicrophone();
    expect(typeof next).toBe("function");
    expect(stopOld).toHaveBeenCalledOnce();
    release();
    expect(microphoneBusy()).toBe(true);
    next();
    expect(microphoneBusy()).toBe(false);
  });
});
