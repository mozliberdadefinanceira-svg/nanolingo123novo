import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { Shell } from "@/components/Shell";
import { SCENARIOS } from "@/lib/dialogs";
import { useProgress } from "@/lib/progress";

export const Route = createFileRoute("/_authenticated/dialogos")({
  head: () => ({ meta: [
    { title: "Modo Diálogo — NanoLingo" },
    { name: "description", content: "Conversas guiadas por voz em inglês americano: café, hotel, aeroporto e direções." },
    { property: "og:title", content: "Modo Diálogo — NanoLingo" },
    { property: "og:description", content: "Pratica conversas reais do dia a dia falando em inglês." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Dialogs,
});

function Dialogs() {
  const p = useProgress();
  const done = p.dialogs ?? [];
  return (
    <Shell>
      <h1 className="font-display text-3xl font-bold">💬 Modo Diálogo</h1>
      <p className="mb-6 text-muted-foreground">Conversa com uma pessoa em inglês. Ela fala, tu respondes ao microfone.</p>
      <div className="grid gap-3">
        {SCENARIOS.map((s) => (
          <Link key={s.id} to="/dialogo/$id" params={{ id: s.id }} className="flex items-center gap-4 rounded-3xl border border-border bg-card p-4">
            <span className="text-4xl">{s.emoji}</span>
            <span className="flex-1"><b className="block font-display text-lg">{s.title}</b><span className="text-sm text-muted-foreground">{s.place} · {s.turns.length} falas</span></span>
            {done.includes(s.id) && <CheckCircle2 className="h-6 w-6 text-success" aria-label="Feito" />}
          </Link>
        ))}
      </div>
    </Shell>
  );
}
