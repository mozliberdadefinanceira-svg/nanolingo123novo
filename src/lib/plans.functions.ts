import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminRole } from "./admin";
import { readPaymentSettings } from "./payments";
import { asPlan, planExpiry, paymentImagePathSchema, paymentRequestSchema, reviewSchema, setPlanSchema } from "./plans";

export const getPaymentImageUrl = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ path: paymentImagePathSchema }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.storage.from("payment-images").createSignedUrl(data.path, 3600);
    if (result.error || !result.data?.signedUrl) throw new Error("Não foi possível abrir a imagem de pagamento.");
    const signed = new URL(result.data.signedUrl);
    const publicBase = process.env["VITE_SUPABASE_URL"];
    if (publicBase) {
      const browserBase = new URL(publicBase);
      signed.protocol = browserBase.protocol;
      signed.host = browserBase.host;
    }
    return signed.toString();
  });

export const getMyPlan = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc("my_plan");
  if (error) throw new Error("Não foi possível verificar o teu plano.");
  return asPlan(data);
});

export const getCheckout = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const [plan, info, profile, requests, expiry] = await Promise.all([
    context.supabase.rpc("my_plan"), context.supabase.rpc("student_payment_info"),
    context.supabase.from("profiles").select("country").eq("id", context.userId).maybeSingle(),
    context.supabase.from("payment_requests").select("id, plan, method, status, rejection_reason, created_at").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(10),
    context.supabase.rpc("my_plan_expiry"),
  ]);
  if (plan.error || info.error || profile.error || requests.error) throw new Error("Não foi possível carregar os planos.");
  return { plan: asPlan(plan.data), settings: readPaymentSettings(info.data), country: profile.data?.country === "BR" ? "BR" as const : "MZ" as const, requests: requests.data ?? [], expiresAt: expiry.error ? null : (expiry.data as string | null) };
});

export const submitPaymentRequest = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => paymentRequestSchema.parse(i)).handler(async ({ context, data }) => {
  if (data.proofPath && !data.proofPath.startsWith(`${context.userId}/`)) throw new Error("Comprovativo inválido.");
  const info = await context.supabase.rpc("student_payment_info");
  if (info.error) throw new Error("Não foi possível verificar os dados de pagamento.");
  const s = readPaymentSettings(info.data);
  const amount = data.country === "BR" ? s.br[data.plan] : s.mz[data.plan];
  const { error } = await context.supabase.from("payment_requests").insert({ user_id: context.userId, plan: data.plan, country: data.country, method: data.method, reference: data.reference, proof_path: data.proofPath, amount });
  if (error) throw new Error(error.code === "23505" ? "Já tens um comprovativo em análise. Aguarda a decisão antes de enviar outro." : "Não foi possível enviar. Confirma os dados e tenta novamente.");
  return { ok: true };
});

const requestRow = z.object({ id: z.string(), user_id: z.string(), plan: z.string(), country: z.string(), method: z.string(), reference: z.string(), proof_path: z.string(), amount: z.string(), status: z.string(), rejection_reason: z.string(), created_at: z.string() });
export const getPendingPaymentCount = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  requireAdminRole(role.data, !!role.error);
  const { count, error } = await context.supabase.from("payment_requests").select("id", { count: "exact", head: true }).eq("status", "pending");
  if (error) throw new Error("Não foi possível contar os pagamentos pendentes.");
  return count ?? 0;
});
export const listPaymentRequests = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  requireAdminRole(role.data, !!role.error);
  const { data, error } = await context.supabase.from("payment_requests").select("id, user_id, plan, country, method, reference, proof_path, amount, status, rejection_reason, created_at").order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error("Não foi possível carregar as solicitações.");
  const rows = requestRow.array().parse(data);
  const students = await context.supabase.rpc("admin_students");
  if (students.error) throw new Error("Não foi possível carregar os alunos.");
  const list = (Array.isArray(students.data) ? students.data : []) as { id: string; name: string; contact: string }[];
  return Promise.all(rows.map(async r => {
    const s = list.find(x => x.id === r.user_id);
    let proofUrl = "";
    if (r.proof_path) {
      const result = await context.supabase.storage.from("payment-proofs").createSignedUrl(r.proof_path, 3600);
      if (result.error) throw new Error("Não foi possível abrir um comprovativo. Tenta novamente.");
      proofUrl = result.data?.signedUrl ?? "";
    }
    return { ...r, name: s?.name ?? "", contact: s?.contact ?? "", proofUrl };
  }));
});

async function writePlan(supabase: SupabaseClient<Database>, userId: string, plan: string, adminId: string) {
  const { error } = await supabase.from("student_access").upsert({ user_id: userId, plan, full_access: plan === "advanced", changed_by: adminId, updated_at: new Date().toISOString(), plan_expires_at: plan === "free" ? null : planExpiry(new Date()).toISOString() });
  if (error) throw new Error("Não foi possível alterar o plano.");
}

export const reviewPaymentRequest = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => reviewSchema.parse(i)).handler(async ({ context, data }) => {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  requireAdminRole(role.data, !!role.error);
  // The database trigger changes access and the decision in the same transaction.
  const { data: req, error } = await context.supabase.from("payment_requests").update({ status: data.approve ? "approved" : "rejected", rejection_reason: data.approve ? "" : data.reason, reviewed_by: context.userId, reviewed_at: new Date().toISOString() }).eq("id", data.id).eq("status", "pending").select("user_id, plan").maybeSingle();
  if (error?.code === "23505") throw new Error("Esta transação ou comprovativo já foi aprovado noutro pedido. Verifica a duplicação e rejeita com o motivo adequado.");
  if (error || !req) throw new Error("Esta solicitação já foi tratada ou não foi possível guardar a decisão.");
  return { ok: true };
});

export const getPaymentStatus = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const [plan, request] = await Promise.all([
    context.supabase.rpc("my_plan"),
    context.supabase.from("payment_requests").select("id, plan, status, rejection_reason").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (plan.error || request.error) throw new Error("Não foi possível verificar a análise do pagamento.");
  return { plan: asPlan(plan.data), request: request.data };
});

export const setStudentPlan = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => setPlanSchema.parse(i)).handler(async ({ context, data }) => {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  requireAdminRole(role.data, !!role.error);
  await writePlan(context.supabase, data.userId, data.plan, context.userId);
  return data;
});
