import { Link } from "@tanstack/react-router";
import { LockKeyhole } from "lucide-react";
import { Shell } from "@/components/Shell";
import { PLAN_LABEL, type Plan } from "@/lib/plans";

export function PlanLock({ need, title }: { need: Exclude<Plan, "free">; title: string }) {
  const upgrade = need === "advanced";
  return <Shell>
    <div className="mx-auto mt-8 max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
      <LockKeyhole className="mx-auto mb-3 size-10 text-primary" />
      <h1 className="font-display text-2xl font-bold">{title}</h1>
      <p className="mt-3 text-muted-foreground">{upgrade
        ? "Chegaste ao fim do Plano Básico. Faz upgrade para o Plano Avançado para continuar até ao Nível 10."
        : "O teste grátis vai até ao tema 1.4. Assina o Plano Básico para continuar a aprender."}</p>
      <Link to="/planos" search={{ plan: need }} className="mt-6 block rounded-2xl bg-primary py-4 font-bold text-primary-foreground">{upgrade ? "Fazer upgrade para" : "Assinar o Plano"} {PLAN_LABEL[need]}</Link>
      <Link to="/" className="mt-3 block py-2 font-semibold text-muted-foreground">Voltar ao início</Link>
    </div>
  </Shell>;
}
