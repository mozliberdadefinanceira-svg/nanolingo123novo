import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startRecording, clearRecording } from "@/lib/mirror";
import { acquireMicrophone, microphoneBusy } from "@/lib/microphone";

beforeEach(() => {
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.stubGlobal("URL", class extends URL {
    static override createObjectURL() { return "blob:test-take"; }
    static override revokeObjectURL() {}
  });
});
afterEach(() => { clearRecording(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe("capsule recorder microphone ownership", () => {
  it("does not open a second stream while recognition owns the microphone", async () => {
    const release = acquireMicrophone();
    const getUserMedia = vi.fn();
    vi.stubGlobal("MediaRecorder", class {});
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    const recorder = startRecording();
    expect(await recorder.ready).toBe(false);
    expect(getUserMedia).not.toHaveBeenCalled();
    await recorder.stop();
    release?.();
  });
  it("releases the microphone after recording and returns the actual audio blob", async () => {
    const trackStop = vi.fn();
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop: trackStop }] }) } });
    vi.stubGlobal("MediaRecorder", class {
      state = "inactive"; mimeType = "audio/webm";
      onstop: (() => void) | null = null;
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      start() { this.state = "recording"; }
      stop() { this.state = "inactive"; this.ondataavailable?.({ data: new Blob(["real-take"]) }); this.onstop?.(); }
    });
    const recorder = startRecording();
    expect(await recorder.ready).toBe(true);
    expect(microphoneBusy()).toBe(true);
    const saved = await recorder.stop();
    expect(saved.blob?.size).toBe(9);
    expect(saved.url).toBe("blob:test-take");
    expect(trackStop).toHaveBeenCalledOnce();
    expect(await recorder.stop()).toBe(saved);
    const release = acquireMicrophone(); expect(release).not.toBeNull(); release?.();
  });
});