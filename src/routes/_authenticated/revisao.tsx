import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { Shell } from "@/components/Shell";
import { Session, drillSteps } from "@/components/Session";
import { ALL_WORDS, shuffle, type Word } from "@/lib/content";
import { getPersonalItems } from "@/lib/personal";
import { reviewIds, useProgress } from "@/lib/progress";
import { Mentor } from "@/components/Mentor";

export const Route = createFileRoute("/_authenticated/revisao")({
  head: () => ({ meta: [
    { title: "Limpar erros — NanoLingo" },
    { name: "description", content: "Revisão rápida por voz das expressões que precisam de mais prática." },
    { property: "og:title", content: "Limpar erros — NanoLingo" },
    { property: "og:description", content: "Treina e limpa as palavras para rever." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Review,
});

function Review() {
  const p = useProgress();
  const [words] = useState<Word[]>(() => {
    const all = [...ALL_WORDS, ...getPersonalItems()];
    return shuffle(reviewIds(p).map((id) => all.find((w) => w.id === id)).filter((w): w is Word => !!w).slice(0, 8));
  });
  const [done, setDone] = useState(false);
  return (
    <Shell nav={false}>
      <div className="mb-4 flex items-center gap-3">
        <Link to="/" aria-label="Sair"><X /></Link>
        <h1 className="font-display text-lg font-bold">🧹 Limpar erros</h1>
      </div>
      {done || !words.length ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <Mentor crop="full" celebrating={done} message={done ? "Mais uma conquista tua!" : "Tudo em dia. Que orgulho do teu caminho!"} />
          <CheckCircle2 className="h-8 w-8 text-success" />
          <h2 className="font-display text-3xl font-bold">{words.length ? "Revisão feita!" : "Nada para rever"}</h2>
          <p className="text-muted-foreground">{reviewIds(p).length ? `Ainda ${reviewIds(p).length} para rever — volta quando quiseres.` : "Nada para rever hoje — as próximas revisões voltam no dia certo."}</p>
          <Link to="/" className="w-full max-w-sm rounded-2xl bg-primary py-4 font-bold text-primary-foreground">Voltar ao início</Link>
        </div>
      ) : (
        <Session initial={drillSteps(words)} onFinish={() => setDone(true)} />
      )}
    </Shell>
  );
}
