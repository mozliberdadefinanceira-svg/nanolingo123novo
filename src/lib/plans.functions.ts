import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminRole } from "./admin";
import { readPaymentSettings } from "./payments";
import { asPlan, paymentRequestSchema, reviewSchema, setPlanSchema } from "./plans";

export const getMyPlan = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc("my_plan");
  if (error) throw new Error("Não foi possível verificar o teu plano.");
  return asPlan(data);
});

export const getCheckout = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const [plan, info, profile, requests] = await Promise.all([
    context.supabase.rpc("my_plan"), context.supabase.rpc("student_payment_info"),
    context.supabase.from("profiles").select("country").eq("id", context.userId).maybeSingle(),
    context.supabase.from("payment_requests").select("id, plan, method, status, created_at").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(10),
  ]);
  if (plan.error || info.error) throw new Error("Não foi possível carregar os planos.");
  return { plan: asPlan(plan.data), settings: readPaymentSettings(info.data), country: profile.data?.country === "BR" ? "BR" as const : "MZ" as const, requests: requests.data ?? [] };
});

export const submitPaymentRequest = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => paymentRequestSchema.parse(i)).handler(async ({ context, data }) => {
  if (data.proofPath && !data.proofPath.startsWith(`${context.userId}/`)) throw new Error("Comprovativo inválido.");
  const info = await context.supabase.rpc("student_payment_info");
  const s = readPaymentSettings(info.data);
  const amount = data.country === "BR" ? s.br[data.plan] : s.mz[data.plan];
  const { error } = await context.supabase.from("payment_requests").insert({ user_id: context.userId, plan: data.plan, country: data.country, method: data.method, reference: data.reference, proof_path: data.proofPath, amount });
  if (error) throw new Error("Não foi possível enviar. Tenta novamente.");
  return { ok: true };
});

const requestRow = z.object({ id: z.string(), user_id: z.string(), plan: z.string(), country: z.string(), method: z.string(), reference: z.string(), proof_path: z.string(), amount: z.string(), status: z.string(), created_at: z.string() });
export const listPaymentRequests = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  requireAdminRole(role.data, !!role.error);
  const { data, error } = await context.supabase.from("payment_requests").select("id, user_id, plan, country, method, reference, proof_path, amount, status, created_at").order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error("Não foi possível carregar as solicitações.");
  const rows = requestRow.array().parse(data);
  const students = await context.supabase.rpc("admin_students");
  const list = (Array.isArray(students.data) ? students.data : []) as { id: string; name: string; contact: string }[];
  return Promise.all(rows.map(async r => {
    const s = list.find(x => x.id === r.user_id);
    const proofUrl = r.proof_path ? (await context.supabase.storage.from("payment-proofs").createSignedUrl(r.proof_path, 3600)).data?.signedUrl ?? "" : "";
    return { ...r, name: s?.name ?? "", contact: s?.contact ?? "", proofUrl };
  }));
});

async function writePlan(supabase: SupabaseClient<Database>, userId: string, plan: string, adminId: string) {
  const { error } = await supabase.from("student_access").upsert({ user_id: userId, plan, full_access: plan === "advanced", changed_by: adminId, updated_at: new Date().toISOString() });
  if (error) throw new Error("Não foi possível alterar o plano.");
}

export const reviewPaymentRequest = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => reviewSchema.parse(i)).handler(async ({ context, data }) => {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  requireAdminRole(role.data, !!role.error);
  const { data: req, error } = await context.supabase.from("payment_requests").update({ status: data.approve ? "approved" : "rejected", reviewed_by: context.userId, reviewed_at: new Date().toISOString() }).eq("id", data.id).eq("status", "pending").select("user_id, plan").maybeSingle();
  if (error || !req) throw new Error("Esta solicitação já foi tratada ou não existe.");
  if (data.approve) {
    const cur = await context.supabase.from("student_access").select("plan").eq("user_id", req.user_id).maybeSingle();
    if (!(cur.data?.plan === "advanced")) await writePlan(context.supabase, req.user_id, req.plan, context.userId);
  }
  return { ok: true };
});

export const setStudentPlan = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => setPlanSchema.parse(i)).handler(async ({ context, data }) => {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  requireAdminRole(role.data, !!role.error);
  await writePlan(context.supabase, data.userId, data.plan, context.userId);
  return data;
});
