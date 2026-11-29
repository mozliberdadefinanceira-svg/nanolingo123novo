import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { comparisonTakes, deleteAllVoiceTakes, deleteVoiceTake, listVoiceTakes, saveVoiceTake, type VoiceTake } from "@/lib/voice-capsules";

const take = (id: string, created: number, text = "Hello", lang = "en-US"): VoiceTake => ({ id, created, text, lang, seconds: 2, blob: new Blob(["voice"], { type: "audio/webm" }) });
beforeEach(deleteAllVoiceTakes);
describe("private before and after voice capsule", () => {
  it("persists a first attempt and a newer recording across database reopen", async () => {
    await saveVoiceTake(take("first", 100)); await saveVoiceTake(take("now", 200));
    expect((await listVoiceTakes()).map((item) => item.id)).toEqual(["first", "now"]);
  });
  it("compares only the same phrase and response language in chronological order", () => {
    const result = comparisonTakes([take("new", 300), take("pt", 200, "Hello", "pt-PT"), take("other", 50, "Goodbye"), take("old", 100, " hello ")], "Hello", "en-US");
    expect(result.map((item) => item.id)).toEqual(["old", "new"]);
  });
  it("allows deleting one recording or all recordings", async () => {
    await saveVoiceTake(take("first", 100)); await saveVoiceTake(take("now", 200));
    await deleteVoiceTake("first");
    expect((await listVoiceTakes()).map((item) => item.id)).toEqual(["now"]);
    await deleteAllVoiceTakes(); expect(await listVoiceTakes()).toEqual([]);
  });
  it("does not save an empty recording", async () => {
    await expect(saveVoiceTake({ ...take("empty", 100), blob: new Blob([]) })).rejects.toThrow();
    expect(await listVoiceTakes()).toEqual([]);
  });
});