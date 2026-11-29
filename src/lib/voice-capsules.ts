import { localAccountId } from "./local-account";

export type VoiceTake = { id: string; text: string; lang: string; created: number; seconds: number; blob: Blob };
export const capsuleKey = (text: string, lang: string) => `${lang.toLowerCase()}:${text.trim().toLowerCase().replace(/\s+/g, " ")}`;

export function comparisonTakes(takes: VoiceTake[], text: string, lang: string) {
  return takes.filter((take) => capsuleKey(take.text, take.lang) === capsuleKey(text, lang)).sort((a, b) => a.created - b.created);
}

export const voiceDatabaseName = (owner: string | null) => `nanolingo-voice-capsules:account:${owner ?? "signed-out"}`;

export async function purgeVoiceDatabase(owner: string | null, legacy = false): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(legacy ? "nanolingo-voice-capsules" : voiceDatabaseName(owner));
    request.onsuccess = () => resolve();
    request.onerror = () => reject(new Error("Não consegui apagar as gravações. Tenta novamente antes de sair."));
    request.onblocked = () => reject(new Error("Fecha as outras abas do NanoLingo para apagar as gravações e sair."));
  });
}

async function database(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") throw new Error("Este navegador não permite guardar gravações locais.");
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(voiceDatabaseName(localAccountId()), 1);
    request.onupgradeneeded = () => { request.result.createObjectStore("takes", { keyPath: "id" }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Não consegui abrir as gravações neste aparelho."));
    request.onblocked = () => reject(new Error("Fecha as outras abas do NanoLingo e tenta novamente."));
  });
}

export async function listVoiceTakes(): Promise<VoiceTake[]> {
  const owner = localAccountId();
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction("takes", "readonly");
      const request = transaction.objectStore("takes").getAll();
      request.onsuccess = () => resolve(owner === localAccountId() ? (request.result as VoiceTake[]).sort((a, b) => a.created - b.created) : []);
      request.onerror = () => reject(new Error("Não consegui ler as tuas gravações."));
    });
  } finally { db.close(); }
}

async function write(action: (store: IDBObjectStore) => void) {
  const owner = localAccountId();
  const db = await database();
  try {
    if (owner !== localAccountId()) throw new Error("A conta mudou. Abre a cápsula da tua conta atual e tenta novamente.");
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("takes", "readwrite");
      action(transaction.objectStore("takes"));
      transaction.oncomplete = () => resolve();
      transaction.onerror = transaction.onabort = () => reject(new Error("Não consegui guardar. Verifica o espaço livre no aparelho."));
    });
  } finally { db.close(); }
}

/** Explicit opt-in only. No network request or upload ever occurs here. */
export async function saveVoiceTake(take: VoiceTake) {
  if (!take.blob.size || !take.text.trim() || take.seconds <= 0) throw new Error("Grava a frase antes de guardar.");
  await write((store) => { store.put(take); });
}
export const deleteVoiceTake = (id: string) => write((store) => { store.delete(id); });
export const deleteAllVoiceTakes = () => write((store) => { store.clear(); });