/** Device data is scoped before any signed-in page can read it. */
const OWNER = "nanolingo:owner";
const LEGACY_KEYS = ["nanolingo:v1", "nanolingo:personal:v1", "nanolingo:warmup-day:v1"];
let active: string | null = null;
const listeners = new Set<() => void>();

export const localAccountId = () => active;
export const accountKey = (key: string, owner = active) => `${key}:account:${owner ?? "signed-out"}`;
export const subscribeAccount = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export function activateLocalAccount(userId: string | null) {
  if (active === userId) return;
  if (userId && localStorage.getItem(OWNER) === userId) {
    // Only a known owner may inherit the old, unscoped device copy.
    for (const key of LEGACY_KEYS) {
      const value = localStorage.getItem(key);
      if (value && !localStorage.getItem(accountKey(key, userId))) localStorage.setItem(accountKey(key, userId), value);
    }
  }
  for (const key of LEGACY_KEYS) localStorage.removeItem(key);
  if (userId) localStorage.setItem(OWNER, userId);
  else localStorage.removeItem(OWNER);
  active = userId;
  listeners.forEach((listener) => listener());
}

export function forgetLocalAccount() {
  const owner = active;
  if (owner) {
    const suffix = `:account:${owner}`;
    for (const key of Object.keys(localStorage)) if (key.startsWith("nanolingo:") && key.endsWith(suffix)) localStorage.removeItem(key);
  }
  for (const key of LEGACY_KEYS) localStorage.removeItem(key);
  activateLocalAccount(null);
}