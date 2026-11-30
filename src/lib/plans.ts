import { z } from "zod";
import { LEVELS } from "./content";

export type Plan = "free" | "basic" | "advanced";
export const PLAN_LABEL: Record<Plan, string> = { free: "Grátis", basic: "Básico", advanced: "Avançado" };
const RANK: Record<Plan, number> = { free: 0, basic: 1, advanced: 2 };
/** First topic that needs each paid plan. */
export const BASIC_FROM = "1.5", ADVANCED_FROM = "4.3";

const order = LEVELS.flatMap(l => l.topics.map(t => t.id));
const pos = (id: string) => order.indexOf(id);

export function requiredPlan(topicId: string): Plan {
  const i = pos(topicId);
  if (i < 0 || i >= pos(ADVANCED_FROM)) return "advanced";
  return i >= pos(BASIC_FROM) ? "basic" : "free";
}
export const asPlan = (v: unknown): Plan => (v === "basic" || v === "advanced" ? v : "free");
export const planAllows = (plan: Plan, topicId: string) => RANK[plan] >= RANK[requiredPlan(topicId)];
/** Plans a student can still buy: never sell the plan they already hold or a downgrade. */
export const purchasablePlans = (plan: Plan): Exclude<Plan, "free">[] => (["basic", "advanced"] as const).filter(p => RANK[p] > RANK[plan]);

export const METHODS = { mpesa: "M-Pesa", emola: "e-Mola", bank: "Transferência bancária", pix: "Pix" } as const;
export type Method = keyof typeof METHODS;
export const methodsFor = (country: "MZ" | "BR"): Method[] => country === "BR" ? ["pix"] : ["mpesa", "emola", "bank"];

export const paymentRequestSchema = z.object({
  plan: z.enum(["basic", "advanced"]), country: z.enum(["MZ", "BR"]), method: z.enum(["mpesa", "emola", "bank", "pix"]),
  reference: z.string().trim().max(200).default(""), proofPath: z.string().trim().max(300).default(""),
}).refine(r => methodsFor(r.country).includes(r.method), "Método inválido para o país.")
  .refine(r => r.reference.length > 0 || r.proofPath.length > 0, "Indica o número da transação ou anexa o comprovativo.");
export const REJECTION_REASONS = ["Comprovativo falso ou adulterado", "Comprovativo duplicado ou já utilizado", "Valor pago divergente do plano", "Dados do pagamento ou do titular divergentes", "Comprovativo ilegível ou incompleto"] as const;
export const SUPPORT_WHATSAPP = "258841291074";
export function paymentSupportLink(id: string, reason: string) {
  const message = `Olá, suporte NanoLingo. O meu pagamento foi recusado pelo administrador. Pedido: ${id}. Motivo: ${reason}. Podem ajudar-me a resolver?`;
  return `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(message)}`;
}
export const reviewSchema = z.object({ id: z.string().uuid(), approve: z.boolean(), reason: z.string().trim().max(1000).default("") })
  .refine(r => r.approve || r.reason.length >= 3, "Escreve o motivo da rejeição.");
export const setPlanSchema = z.object({ userId: z.string().uuid(), plan: z.enum(["free", "basic", "advanced"]) });
/** Admin uploads use UUID filenames; rejecting traversal keeps signed URLs inside that flat image set. */
export const paymentImagePathSchema = z.string().trim().min(1).max(300).regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*\.[a-zA-Z0-9]{1,10}$/, "Imagem inválida.");

/** Paid plans last exactly 3 months from activation. */
export const PLAN_MONTHS = 3;
export function planExpiry(from: Date) { const d = new Date(from); d.setMonth(d.getMonth() + PLAN_MONTHS); return d; }
export function daysLeft(expiresAt: string | null, now: Date) {
  if (!expiresAt) return null;
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now.getTime()) / 86_400_000));
}

/** Shows the start of a Pix copy-and-paste code and masks the rest. */
export function maskPixCode(code: string, visible = 18) {
  const c = code.trim();
  return c.length <= visible ? c : `${c.slice(0, visible)}••••••••`;
}
/** Checkout country follows the chosen method: Pix is paid in Brazil, mobile money in Mozambique. */
export const countryForMethod = (m: Method): "MZ" | "BR" => (m === "pix" ? "BR" : "MZ");
