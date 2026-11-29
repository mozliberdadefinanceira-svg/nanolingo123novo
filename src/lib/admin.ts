import { z } from "zod";
import { LEVELS } from "./content";

export const studentSchema = z.object({
  id: z.string().uuid(), name: z.string(), country: z.string(), contact: z.string(),
  lastAccessAt: z.string().nullable(), lastPracticeDay: z.string().nullable(),
  fullAccess: z.boolean(), createdAt: z.string(),
  progress: z.object({ examsPassed: z.array(z.number()).default([]), topicsDone: z.array(z.string()).default([]) }),
});
export type Student = z.infer<typeof studentSchema>;
export type AdminFilters = { q: string; country: string; classe: string; status: string; created: string };
export const accessChangeSchema = z.object({ userId: z.string().uuid(), fullAccess: z.boolean() });

/** Same active topic/exam rule as the learning home, never the onboarding self-assessment. */
export function studentClass(p: Student["progress"]) {
  const passed = p.examsPassed ?? [], done = p.topicsDone ?? [];
  const open = LEVELS.filter(l => l.n === 1 || passed.includes(l.n - 1));
  const pending = open.find(l => l.topics.some(t => !done.includes(t.id)));
  return pending?.n ?? open.find(l => !passed.includes(l.n))?.n ?? LEVELS.at(-1)?.n ?? 1;
}
export const calendarDay = (date: Date, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
function shiftDay(day: string, amount: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}
export function accountCreatedInPeriod(createdAt: string, period: string, now: Date, timeZone: string) {
  if (!period) return true;
  const created = new Date(createdAt);
  if (!Number.isFinite(created.getTime())) return false;
  const today = calendarDay(now, timeZone), createdDay = calendarDay(created, timeZone);
  if (period === "today") return createdDay === today;
  if (period === "yesterday") return createdDay === shiftDay(today, -1);
  if (period === "week") {
    const date = new Date(`${today}T00:00:00Z`);
    const monday = shiftDay(today, -((date.getUTCDay() + 6) % 7));
    return createdDay >= monday && createdDay <= today;
  }
  return true;
}
export function enteredToday(s: Student, now: Date, timeZone: string) {
  if (!s.lastAccessAt) return false;
  const access = new Date(s.lastAccessAt);
  return Number.isFinite(access.getTime()) && calendarDay(access, timeZone) === calendarDay(now, timeZone);
}
const normalized = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function filterStudents(rows: Student[], f: AdminFilters, now: Date, timeZone: string) {
  const q = normalized(f.q.trim()), digits = q.replace(/\D/g, "");
  return rows.filter(s => (!q || normalized(s.name).includes(q) || normalized(s.contact).includes(q) || (digits.length > 0 && /^[\d\s+().-]+$/.test(q) && s.contact.replace(/\D/g, "").includes(digits)))
    && (!f.country || s.country === f.country) && (!f.classe || studentClass(s.progress) === Number(f.classe))
    && (!f.status || enteredToday(s, now, timeZone) === (f.status === "today"))
    && accountCreatedInPeriod(s.createdAt, f.created, now, timeZone));
}
export function studentSummary(rows: Student[], now: Date, timeZone: string) {
  const countries: Record<string, number> = {};
  for (const s of rows) countries[s.country] = (countries[s.country] ?? 0) + 1;
  const full = rows.filter(s => s.fullAccess).length;
  return { total: rows.length, active: rows.filter(s => enteredToday(s, now, timeZone)).length, full, free: rows.length - full, countries };
}
export function requireAdminRole(isAdmin: boolean | null, failed: boolean) {
  if (failed || isAdmin !== true) throw new Error("Acesso reservado ao administrador.");
}
