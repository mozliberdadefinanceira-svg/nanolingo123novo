import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { accessChangeSchema, requireAdminRole, studentSchema } from "./admin";

export const getAdminStatus = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error) throw new Error("Não foi possível verificar o acesso de administrador.");
  return data === true;
});
export const getAdminStudents = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  requireAdminRole(role.data, !!role.error);
  const { data, error } = await context.supabase.rpc("admin_students");
  if (error) throw new Error("Não foi possível carregar os alunos. Tenta novamente.");
  return studentSchema.array().parse(data);
});
export const changeStudentAccess = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => accessChangeSchema.parse(input)).handler(async ({ context, data }) => {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  requireAdminRole(role.data, !!role.error);
  const { error } = await context.supabase.from("student_access").upsert({ user_id: data.userId, full_access: data.fullAccess, plan: data.fullAccess ? "advanced" : "free", changed_by: context.userId, updated_at: new Date().toISOString() });
  if (error) throw new Error("Não foi possível alterar o acesso. Tenta novamente.");
  return { userId: data.userId, fullAccess: data.fullAccess };
});
