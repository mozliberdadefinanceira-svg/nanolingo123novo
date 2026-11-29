import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminRole } from "./admin";
import { cashWithdrawalSchema, payoutSchema, reviewWithdrawalSchema, type Currency, type Wallet } from "./partners";

type Commission = { amount: number; currency: Currency; plan: string; availableAt: string };
export type PartnerOverview = {
  code: string | null; isAdmin: boolean; wallets: Record<Currency, Wallet>;
  level1: { id: string; name: string; joinedAt: string; country: string; plan: string; commissions: Commission[] }[];
  level2: { name: string; joinedAt: string; via: string }[];
  withdrawals: { id: string; currency: Currency; amount: number; method: string; status: string; reason: string; createdAt: string }[];
  payout: Partial<Record<Currency, { holder: string; method: string; account: string; keyType: string }>>;
};
const num = (w: Record<string, unknown>): Wallet => ({ pending: Number(w["pending"] ?? 0), earned: Number(w["earned"] ?? 0), inReview: Number(w["inReview"] ?? 0), withdrawn: Number(w["withdrawn"] ?? 0) });

export const getPartnerOverview = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc("my_partner_overview");
  if (error || !data) throw new Error("Não foi possível carregar a tua área de parceiro.");
  const d = data as unknown as PartnerOverview & { wallets: Record<Currency, Record<string, unknown>> };
  return { ...d, wallets: { MZN: num(d.wallets.MZN), BRL: num(d.wallets.BRL) },
    level1: d.level1.map(p => ({ ...p, commissions: p.commissions.map(c => ({ ...c, amount: Number(c.amount) })) })),
    withdrawals: d.withdrawals.map(w => ({ ...w, amount: Number(w.amount) })) } as PartnerOverview;
});

const friendly = (m: string) => m.includes("Insufficient") ? "Saldo insuficiente para saque (mínimo de 120 MT / R$ 12,00)" : m.includes("not partners") ? "Administradores não participam como parceiros." : "Não foi possível guardar. Confirma os dados.";

export const requestWithdrawal = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => payoutSchema.parse(i)).handler(async ({ context, data }) => {
  const { data: amount, error } = await context.supabase.rpc("request_partner_withdrawal", { _currency: data.currency, _holder: data.holder, _method: data.method, _account: data.account, _key_type: data.keyType });
  if (error) throw new Error(friendly(error.message));
  return { amount: Number(amount) };
});

export const savePayout = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => payoutSchema.parse(i)).handler(async ({ context, data }) => {
  const { error } = await context.supabase.rpc("save_partner_payout", { _currency: data.currency, _holder: data.holder, _method: data.method, _account: data.account, _key_type: data.keyType });
  if (error) throw new Error(friendly(error.message));
  return { ok: true };
});

export type CashRow = { revenue: number; reserve: number; inReview: number; partnerPaid: number; adminOut: number; balance: number; free: number };
export type AdminFinance = {
  cash: Record<Currency, CashRow>;
  withdrawals: { id: string; name: string; createdAt: string; amount: number; currency: Currency; holder: string; method: string; account: string; keyType: string; status: string; reason: string }[];
  adminWithdrawals: { currency: Currency; amount: number; note: string; createdAt: string }[];
  ranking: { name: string; invited: number; mzn: number; brl: number }[];
};
async function admin(context: { supabase: any; userId: string }) {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  requireAdminRole(role.data, !!role.error);
}
export const getAdminFinance = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await admin(context);
  const { data, error } = await context.supabase.rpc("admin_partner_finance");
  if (error || !data) throw new Error("Não foi possível carregar o caixa.");
  const d = data as unknown as AdminFinance;
  const cash = Object.fromEntries((["MZN", "BRL"] as const).map(c => [c, Object.fromEntries(Object.entries(d.cash[c] ?? {}).map(([k, v]) => [k, Number(v)]))])) as Record<Currency, CashRow>;
  return { ...d, cash, withdrawals: d.withdrawals.map(w => ({ ...w, amount: Number(w.amount) })), adminWithdrawals: d.adminWithdrawals.map(a => ({ ...a, amount: Number(a.amount) })), ranking: d.ranking.map(r => ({ ...r, invited: Number(r.invited), mzn: Number(r.mzn), brl: Number(r.brl) })) } as AdminFinance;
});
export const reviewWithdrawal = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => reviewWithdrawalSchema.parse(i)).handler(async ({ context, data }) => {
  await admin(context);
  const { error } = await context.supabase.rpc("review_partner_withdrawal", { _id: data.id, _pay: data.pay, _reason: data.reason });
  if (error) throw new Error("Este saque já foi tratado ou não foi possível guardar.");
  return { ok: true };
});
export const recordCashWithdrawal = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => cashWithdrawalSchema.parse(i)).handler(async ({ context, data }) => {
  await admin(context);
  const { error } = await context.supabase.rpc("record_admin_cash_withdrawal", { _currency: data.currency, _amount: data.amount, _note: data.note });
  if (error) throw new Error("Não foi possível registar a retirada.");
  return { ok: true };
});

export type PartnerNetwork = { id: string; name: string; country: string; invited: { name: string; country: string; joinedAt: string; plan: string; sub: { name: string; joinedAt: string }[] }[] }[];
export const getPartnerNetwork = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await admin(context);
  const { data, error } = await context.supabase.rpc("admin_partner_network");
  if (error) throw new Error("Não foi possível carregar a rede de parceiros.");
  return (data ?? []) as unknown as PartnerNetwork;
});
