import { Link } from "@tanstack/react-router";
import { ShieldCheck, Users } from "lucide-react";

const ALL = { q: "", country: "", classe: "", status: "" as const, created: "" as const };
export function AdminTabs({ active }: { active: "admin" | "partners" }) {
  const cls = (on: boolean) => `flex flex-1 items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-bold transition-colors ${on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary"}`;
  return <nav aria-label="Áreas do administrador" className="flex w-full max-w-md gap-1 rounded-lg border border-border bg-card p-1">
    <Link to="/administracao" search={ALL} aria-current={active === "admin" ? "page" : undefined} className={cls(active === "admin")}><ShieldCheck className="size-4" />Administração</Link>
    <Link to="/administracao/parceiros" aria-current={active === "partners" ? "page" : undefined} className={cls(active === "partners")}><Users className="size-4" />Parceiros</Link>
  </nav>;
}
