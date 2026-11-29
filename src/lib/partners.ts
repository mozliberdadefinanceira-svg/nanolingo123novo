import { z } from "zod";

export type Currency = "MZN" | "BRL";
/** Commission per approved first-level sale; mirrored in the database trigger. */
export const COMMISSION: Record<Currency, { basic: number; advanced: number }> = { MZN: { basic: 100, advanced: 165 }, BRL: { basic: 10, advanced: 16.9 } };
export const WITHDRAW_MIN: Record<Currency, number> = { MZN: 120, BRL: 12 };
export const PENDING_HOURS = 24;
export const PIX_KEY_TYPES = { phone: "Telefone", email: "E-mail", cpf: "CPF", random: "Chave aleatória" } as const;
export type PixKeyType = keyof typeof PIX_KEY_TYPES;

export const money = (v: number, c: Currency) => c === "BRL" ? `R$ ${v.toFixed(2).replace(".", ",")}` : `${Number.isInteger(v) ? v : v.toFixed(2)} MT`;
export const commissionFor = (c: Currency, plan: "basic" | "advanced") => COMMISSION[c][plan];
export const commissionStatus = (availableAt: string, now: Date) => new Date(availableAt) <= now ? "Disponível" : "Pendente";

export type Wallet = { pending: number; earned: number; inReview: number; withdrawn: number };
export const availableBalance = (w: Wallet) => Math.max(0, +(w.earned - w.inReview - w.withdrawn).toFixed(2));
export const canWithdraw = (w: Wallet, c: Currency) => availableBalance(w) >= WITHDRAW_MIN[c];
export const insufficientMessage = "Saldo insuficiente para saque (mínimo de 120 MT / R$ 12,00)";

/** Local 9-digit Mozambican number, without +258 / 258. */
export function localMzNumber(raw: string) {
  const d = raw.replace(/\D/g, "");
  return d.length > 9 && d.startsWith("258") ? d.slice(3) : d.slice(-9);
}
export function cleanPixKey(raw: string, type: string) {
  const t = raw.trim();
  if (type === "cpf" || type === "phone") return t.replace(/[^\d+]/g, "");
  return t.replace(/\s+/g, "");
}

export const payoutSchema = z.object({
  currency: z.enum(["MZN", "BRL"]), holder: z.string().trim().min(3, "Escreve o nome do titular.").max(120),
  method: z.enum(["mpesa", "emola", "pix"]), account: z.string().trim().min(5, "Indica o número ou a chave.").max(120),
  keyType: z.string().default(""),
}).refine(p => p.currency === "BRL" ? p.method === "pix" && p.keyType in PIX_KEY_TYPES : p.method !== "pix", "Método inválido para a moeda.");
export type Payout = z.infer<typeof payoutSchema>;
export const reviewWithdrawalSchema = z.object({ id: z.string().uuid(), pay: z.boolean(), reason: z.string().trim().max(1000).default("") })
  .refine(r => r.pay || r.reason.length >= 3, "Escreve o motivo da rejeição.");
export const cashWithdrawalSchema = z.object({ currency: z.enum(["MZN", "BRL"]), amount: z.number().positive().max(1e9), note: z.string().trim().max(300).default("") });
export const WITHDRAW_REJECTIONS = ["Número ou chave incorretos", "Nome do titular não confere", "Conta não aceita transferências"] as const;

export type WithdrawalFilters = { view: "pending" | "history"; country: "" | "MZ" | "BR"; from: string; to: string };
export function filterWithdrawals<T extends { status: string; createdAt: string; currency: Currency }>(rows: T[], filters: WithdrawalFilters, timeZone: string) {
  return rows.filter(row => {
    if (filters.view === "pending" ? row.status !== "pending" : row.status === "pending") return false;
    if (filters.country && row.currency !== (filters.country === "MZ" ? "MZN" : "BRL")) return false;
    if (!filters.from && !filters.to) return true;
    const created = new Date(row.createdAt);
    if (!Number.isFinite(created.getTime())) return false;
    const day = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(created);
    return (!filters.from || day >= filters.from) && (!filters.to || day <= filters.to);
  });
}
