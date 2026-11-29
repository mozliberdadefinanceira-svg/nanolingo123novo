import type { Locale } from "./content";
import type { Progress, WordStat } from "./progress";

export type Country = { code: string; name: string; flag: string; dial: string; locale: Locale; phoneLengths: readonly number[] };
export const COUNTRIES: Country[] = [
  { code: "MZ", name: "Moçambique", flag: "🇲🇿", dial: "258", locale: "mz", phoneLengths: [9] },
  { code: "AO", name: "Angola", flag: "🇦🇴", dial: "244", locale: "mz", phoneLengths: [9] },
  { code: "PT", name: "Portugal", flag: "🇵🇹", dial: "351", locale: "mz", phoneLengths: [9] },
  { code: "BR", name: "Brasil", flag: "🇧🇷", dial: "55", locale: "br", phoneLengths: [10, 11] },
  { code: "CV", name: "Cabo Verde", flag: "🇨🇻", dial: "238", locale: "mz", phoneLengths: [7] },
  { code: "GW", name: "Guiné-Bissau", flag: "🇬🇼", dial: "245", locale: "mz", phoneLengths: [9] },
  { code: "ST", name: "São Tomé e Príncipe", flag: "🇸🇹", dial: "239", locale: "mz", phoneLengths: [7] },
  { code: "TL", name: "Timor-Leste", flag: "🇹🇱", dial: "670", locale: "mz", phoneLengths: [7, 8] },
];
export const countryOf = (code: string) => COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0]!;

/** Full international digits: "+258 84…" / "00258…" stay as typed, local numbers get the country code. */
export function phoneDigits(input: string, dial: string) {
  const raw = input.trim();
  const digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+")) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  return dial + digits.replace(/^0+/, "");
}
/** Phone accounts sign in with a fixed internal address derived from the number. */
export const phoneLogin = (input: string, dial: string) => `${phoneDigits(input, dial)}@telefone.nanolingo.app`;
export const maxPhoneDigits = (country: Country) => Math.max(...country.phoneLengths);
/** Keep only national digits, accept a pasted international prefix, and hard-stop at the country's limit. */
export function limitNationalPhone(input: string, country: Country) {
  const raw = input.trim();
  const digits = raw.replace(/\D/g, "");
  const withoutInternationalPrefix = raw.startsWith("+") && digits.startsWith(country.dial)
    ? digits.slice(country.dial.length)
    : raw.startsWith("00") && digits.startsWith(`00${country.dial}`)
      ? digits.slice(country.dial.length + 2)
      : digits;
  return withoutInternationalPrefix.slice(0, maxPhoneDigits(country));
}
export const validPhone = (input: string, country: Country) => country.phoneLengths.includes(input.replace(/\D/g, "").length);
export const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
/** Any password the person types is accepted; this prefix only satisfies the sign-in service's minimum length. */
export const authPassword = (password: string) => `nanolingo:${password}`;

const union = <T,>(a: T[] = [], b: T[] = []) => [...new Set([...a, ...b])];
const maxOpt = (a?: number, b?: number) => (a === undefined && b === undefined ? undefined : Math.max(a ?? 0, b ?? 0));
const practiced = (s: WordStat) => s.correct + s.wrong;

/** Merges progress from two devices so nothing learned on either is lost. */
export function mergeProgress(local: Progress, remote: Partial<Progress> | null | undefined): Progress {
  if (!remote || Object.keys(remote).length === 0) return local;
  const r = { ...local, ...remote } as Progress;
  const words: Record<string, WordStat> = { ...(remote.words ?? {}) };
  for (const [id, s] of Object.entries(local.words)) {
    const o = words[id];
    if (!o || practiced(s) >= practiced(o)) words[id] = s;
  }
  const lastDay = [local.lastDay, remote.lastDay ?? null].filter((d): d is string => !!d).sort().at(-1) ?? null;
  const out: Progress = {
    ...r,
    locale: local.locale,
    xp: Math.max(local.xp, remote.xp ?? 0),
    streakDays: lastDay === local.lastDay && lastDay === remote.lastDay ? Math.max(local.streakDays, remote.streakDays ?? 0) : lastDay === local.lastDay ? local.streakDays : remote.streakDays ?? 0,
    lastDay,
    words,
    topicsDone: union(local.topicsDone, remote.topicsDone),
    examsPassed: union(local.examsPassed, remote.examsPassed),
    onboarded: !!(local.onboarded || remote.onboarded),
  };
  const lists = ["focus", "checkpoints", "dialogs", "guidesSeen"] as const;
  for (const k of lists) { const v = union(local[k], remote[k]); if (v.length) out[k] = v; }
  const highs = ["feverHigh", "matchHigh", "casualHigh"] as const;
  for (const k of highs) { const v = maxOpt(local[k], remote[k]); if (v !== undefined) out[k] = v; }
  if (local.rewards || remote.rewards) out.rewards = { ids: union(local.rewards?.ids, remote.rewards?.ids), claims: union(local.rewards?.claims, remote.rewards?.claims) };
  const ls = local.spoken, rs = remote.spoken;
  if (ls || rs) out.spoken = !ls ? rs! : !rs ? ls : ls.day === rs.day ? { day: ls.day, seconds: Math.max(ls.seconds, rs.seconds) } : (ls.day > rs.day ? ls : rs);
  return out;
}
