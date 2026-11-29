import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { accountKey, activateLocalAccount, forgetLocalAccount, localAccountId } from "@/lib/local-account";
import { DEFAULT, readProgress, replaceProgress } from "@/lib/progress";
import { addPersonalItem, createPersonalItem, getPersonalItems, finishWarmup, warmupDue } from "@/lib/personal";
import { listVoiceTakes, saveVoiceTake, purgeVoiceDatabase, voiceDatabaseName } from "@/lib/voice-capsules";
import { flushAndForget } from "@/lib/cloud-sync";

const cloud = vi.hoisted(() => ({ fails: false }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ upsert: async () => ({ error: cloud.fails ? new Error("offline") : null }) }) } }));
beforeEach(async () => {
  forgetLocalAccount(); localStorage.clear(); cloud.fails = false;
  await purgeVoiceDatabase("learner-a"); await purgeVoiceDatabase("learner-b");
});
describe("complete device account isolation", () => {
  it("switching accounts never merges progress or notebook notes", () => {
    activateLocalAccount("learner-a"); replaceProgress({ ...DEFAULT, xp: 120, mentorNote: "Private A", topicsDone: ["first"] });
    activateLocalAccount("learner-b");
    expect(readProgress().xp).toBe(0); expect(readProgress().mentorNote).toBeUndefined(); expect(readProgress().topicsDone).toEqual([]);
    replaceProgress({ ...DEFAULT, xp: 30 }); activateLocalAccount("learner-a"); expect(readProgress().xp).toBe(120);
  });
  it("switching accounts clears object caches and separates warm-up history", () => {
    activateLocalAccount("learner-a"); addPersonalItem(createPersonalItem("Meu livro", "My book")); finishWarmup();
    expect(getPersonalItems().some((item) => item.custom)).toBe(true);
    activateLocalAccount("learner-b");
    expect(getPersonalItems().some((item) => item.custom)).toBe(false); expect(warmupDue()).toBe(true);
    activateLocalAccount("learner-a"); expect(warmupDue()).toBe(false);
  });
  it("recordings remain in distinct account databases, even with matching recording IDs", async () => {
    activateLocalAccount("learner-a");
    await saveVoiceTake({ id: "same", text: "Hello", lang: "en-US", created: 1, seconds: 2, blob: new Blob(["A"]) });
    activateLocalAccount("learner-b"); expect(await listVoiceTakes()).toEqual([]);
    await saveVoiceTake({ id: "same", text: "Goodbye", lang: "en-US", created: 2, seconds: 2, blob: new Blob(["B"]) });
    expect((await listVoiceTakes())[0]?.text).toBe("Goodbye");
    activateLocalAccount("learner-a"); expect((await listVoiceTakes())[0]?.text).toBe("Hello");
  });
  it("logout removes progress, personal objects, warm-up and audio data", async () => {
    activateLocalAccount("learner-a"); replaceProgress({ ...DEFAULT, xp: 120 });
    addPersonalItem(createPersonalItem("Meu livro", "My book")); finishWarmup();
    await saveVoiceTake({ id: "take", text: "Hello", lang: "en-US", created: 1, seconds: 2, blob: new Blob(["A"]) });
    await flushAndForget();
    expect(localAccountId()).toBeNull(); expect(localStorage.getItem(accountKey("nanolingo:v1", "learner-a"))).toBeNull();
    expect(localStorage.getItem(accountKey("nanolingo:personal:v1", "learner-a"))).toBeNull();
    expect(localStorage.getItem(accountKey("nanolingo:warmup-day:v1", "learner-a"))).toBeNull();
    expect((await indexedDB.databases()).some((db) => db.name === voiceDatabaseName("learner-a"))).toBe(false);
    activateLocalAccount("learner-a"); expect(await listVoiceTakes()).toEqual([]); expect(readProgress().xp).toBe(0);
  });
  it("never transfers unowned legacy data to a newly created account", () => {
    localStorage.setItem("nanolingo:v1", JSON.stringify({ ...DEFAULT, xp: 999 }));
    localStorage.setItem("nanolingo:personal:v1", JSON.stringify([{ id: "private", en: "Book", pt: "Livro" }]));
    activateLocalAccount("learner-b");
    expect(readProgress().xp).toBe(0); expect(getPersonalItems().some((item) => item.id === "private")).toBe(false);
  });
  it("migrates legacy progress only when its saved owner matches the active account", () => {
    localStorage.setItem("nanolingo:owner", "learner-a"); localStorage.setItem("nanolingo:v1", JSON.stringify({ ...DEFAULT, xp: 80 }));
    activateLocalAccount("learner-a"); expect(readProgress().xp).toBe(80); expect(localStorage.getItem("nanolingo:v1")).toBeNull();
  });
  it("does not delete unsynced progress if the cloud save fails", async () => {
    activateLocalAccount("learner-a"); replaceProgress({ ...DEFAULT, xp: 70 }); cloud.fails = true;
    await expect(flushAndForget()).rejects.toThrow();
    expect(localAccountId()).toBe("learner-a"); expect(readProgress().xp).toBe(70);
  });
});