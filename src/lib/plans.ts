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
export const reviewSchema = z.object({ id: z.string().uuid(), approve: z.boolean() });
export const setPlanSchema = z.object({ userId: z.string().uuid(), plan: z.enum(["free", "basic", "advanced"]) });
