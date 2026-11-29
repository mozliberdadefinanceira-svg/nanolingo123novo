import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAdminRole } from "./admin";
import { paymentSettingsSchema, readPaymentSettings } from "./payments";
import type { Json } from "@/integrations/supabase/types";

export const getPaymentSettings = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  requireAdminRole(role.data, !!role.error);
  const { data, error } = await context.supabase.from("payment_settings").select("data, updated_at").eq("id", 1).maybeSingle();
  if (error) throw new Error("Não foi possível carregar os pagamentos.");
  return { settings: readPaymentSettings(data?.data), updatedAt: data?.updated_at ?? null };
});
export const savePaymentSettings = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => paymentSettingsSchema.parse(input)).handler(async ({ context, data }) => {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  requireAdminRole(role.data, !!role.error);
  const updatedAt = new Date().toISOString();
  const { error } = await context.supabase.from("payment_settings").upsert({ id: 1, data: data as unknown as Json, updated_by: context.userId, updated_at: updatedAt });
  if (error) throw new Error("Não foi possível guardar. Tenta novamente.");
  return { updatedAt };
});
