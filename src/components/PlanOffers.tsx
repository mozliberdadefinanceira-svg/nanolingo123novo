import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLAN_LABEL, purchasablePlans, type Plan } from "@/lib/plans";
import type { PaymentSettings } from "@/lib/payments";

export type PaidPlan = Exclude<Plan, "free">;

const BENEFITS: Record<PaidPlan, string[]> = {
  basic: [
    "Ideal para começar a falar inglês",
    "Desbloqueia os temas 1.5 até 4.2 (\"O fim de semana\")",
    "Aulas com voz, pronúncia e revisão",
    "Validade de 3 meses",
  ],
  advanced: [
    "Acesso total: do tema 4.3 até ao Nível 10",
    "Inclui tudo do Básico — não precisas pagar o Básico antes",
    "Diálogos, exames e todas as classes",
    "Validade de 3 meses",
  ],
};

export function PlanOffers({ currentPlan, settings, pending = false, onSelect }: {
  currentPlan: Plan;
  settings: PaymentSettings;
  pending?: boolean;
  onSelect: (plan: PaidPlan) => void;
}) {
  const options = purchasablePlans(currentPlan);
  const price = (plan: PaidPlan, country: "mz" | "br") => {
    const value = settings[country][plan];
    if (!value) return "—";
    return country === "mz" ? `${value} MT` : `R$ ${value}`;
  };

  return (
    <div className="mt-4 grid gap-4">
      {(["basic", "advanced"] as const).map((plan) => {
        const purchasable = options.includes(plan);
        const disabled = !purchasable || pending;
        return (
          <article key={plan} className={`flex flex-col rounded-2xl border-2 p-5 ${plan === "advanced" ? "border-primary bg-primary/5" : "border-border bg-card"}`}>
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-display text-2xl font-bold">Plano {PLAN_LABEL[plan]}</h2>
              {plan === "advanced" && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">Acesso total</span>}
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-primary">
              🇲🇿 {price(plan, "mz")} <span className="text-muted-foreground">·</span> 🇧🇷 {price(plan, "br")}
            </p>
            <ul className="mt-3 flex-1 space-y-1.5 text-sm">
              {BENEFITS[plan].map((benefit) => <li key={benefit} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" />{benefit}</li>)}
            </ul>
            <Button size="lg" className="mt-5 w-full" disabled={disabled} onClick={() => onSelect(plan)}>
              {pending ? "Comprovativo em análise" : purchasable ? "Fazer pagamento" : "Plano já ativo"}
            </Button>
          </article>
        );
      })}
    </div>
  );
}
