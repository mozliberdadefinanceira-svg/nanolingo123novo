import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { mergeProgress } from "./account";
import { readProgress, replaceProgress, subscribeProgress, type Progress } from "./progress";
import { activateLocalAccount, forgetLocalAccount, localAccountId } from "./local-account";
import { purgeVoiceDatabase } from "./voice-capsules";

let stop: (() => void) | null = null;
let current: string | null = null;

async function push(userId: string, p: Progress) {
  const { error } = await supabase.from("user_progress").upsert({ user_id: userId, data: p as unknown as Json, updated_at: new Date().toISOString() });
  return !error;
}

/** Signed-in progress: merge the cloud copy once, then save every change (retrying when back online). */
export async function startCloudSync(userId: string) {
  if (current === userId) return;
  stopCloudSync();
  current = userId;
  activateLocalAccount(userId);
  // The legacy capsule database had no owner; never expose it to a new account.
  void purgeVoiceDatabase(null, true).catch(() => undefined);
  let dirty = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = async () => {
    if (!dirty || current !== userId || localAccountId() !== userId || !navigator.onLine) return;
    dirty = false;
    if (!(await push(userId, readProgress()))) dirty = true;
  };
  const schedule = () => { dirty = true; clearTimeout(timer); timer = setTimeout(() => void flush(), 1500); };
  const onHide = () => { if (document.visibilityState === "hidden") void flush(); };
  let lastVisit = 0;
  const recordVisit = async () => {
    if (!navigator.onLine || current !== userId || document.visibilityState === "hidden" || Date.now() - lastVisit < 60000) return;
    const { error } = await supabase.rpc("record_student_visit");
    if (!error) lastVisit = Date.now();
  };
  const onVisible = () => { if (document.visibilityState === "visible") void recordVisit(); };
  const onOnline = () => { void flush(); void recordVisit(); };
  const unsub = subscribeProgress(schedule);
  window.addEventListener("online", onOnline);
  document.addEventListener("visibilitychange", onHide);
  document.addEventListener("visibilitychange", onVisible);
  void recordVisit();
  stop = () => { unsub(); clearTimeout(timer); window.removeEventListener("online", onOnline); document.removeEventListener("visibilitychange", onHide); document.removeEventListener("visibilitychange", onVisible); };
  const { data } = await supabase.from("user_progress").select("data").eq("user_id", userId).maybeSingle();
  if (current !== userId || localAccountId() !== userId) return;
  if (data?.data && typeof data.data === "object") replaceProgress(mergeProgress(readProgress(), data.data as Partial<Progress>));
  await flush();
}

export function stopCloudSync() { stop?.(); stop = null; current = null; }

/** Sign-out leaves no learner data behind for the next person on this device. */
export async function flushAndForget() {
  const id = localAccountId();
  if (id && (!navigator.onLine || !(await push(id, readProgress())))) throw new Error("Liga a internet para guardar o teu progresso na nuvem antes de sair. Os teus dados continuam seguros nesta conta.");
  await purgeVoiceDatabase(id);
  await purgeVoiceDatabase(null, true);
  stopCloudSync();
  forgetLocalAccount();
}

/** Session check that keeps working offline: validate with the server when online, trust the saved session otherwise. */
export async function signedInUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) { activateLocalAccount(null); return null; }
  if (typeof navigator !== "undefined" && !navigator.onLine) { activateLocalAccount(data.session.user.id); return data.session.user.id; }
  const { data: u, error } = await supabase.auth.getUser();
  const id = u.user?.id ?? (error && /fetch|network/i.test(error.message) ? data.session.user.id : null);
  activateLocalAccount(id);
  return id;
}
