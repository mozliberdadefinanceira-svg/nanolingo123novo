import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, Flame, X } from "lucide-react";
import { Shell } from "@/components/Shell";
import { Session, lessonSteps } from "@/components/Session";
import { focusWords, injectFocus } from "@/lib/focus";
import { readProgress as read } from "@/lib/progress";
import { dailyPersonalItems, finishWarmup, getPersonalItems } from "@/lib/personal";

export const Route = createFileRoute("/_authenticated/aquecimento")({
  head: () => ({ meta: [
    { title: "Aquecimento do Dia — NanoLingo" },
    { name: "description", content: "Um minuto para aprender e repetir os teus objetos pessoais em inglês americano." },
    { property: "og:title", content: "Aquecimento do Dia — NanoLingo" },
    { property: "og:description", content: "Aprende primeiro e pratica depois com os teus objetos pessoais." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Warmup,
});

function Warmup() {
  const [steps] = useState(() => lessonSteps(injectFocus(dailyPersonalItems(getPersonalItems()), focusWords(read()), 2)));
  const [done, setDone] = useState(false);
  return (
    <Shell nav={false}>
      <div className="mb-4 flex items-center gap-3">
        <Link to="/" aria-label="Sair"><X /></Link>
        <h1 className="flex items-center gap-2 font-display text-lg font-bold"><Flame className="h-5 w-5 text-primary" />Aquecimento do Dia · 1 minuto</h1>
      </div>
      {done ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <CheckCircle2 className="h-20 w-20 text-success" />
          <h2 className="font-display text-3xl font-bold">Aquecimento feito!</h2>
          <p className="text-muted-foreground">Primeiro aprendeste e repetiste; depois praticaste. Estes objetos voltarão nas próximas lições.</p>
          <Link to="/" className="w-full max-w-sm rounded-2xl bg-primary py-4 font-bold text-primary-foreground">Começar o meu dia</Link>
        </div>
      ) : (
        <>
          <p className="mb-4 rounded-2xl bg-secondary px-4 py-3 text-center text-sm font-semibold text-secondary-foreground">Ouve, vê a pronúncia e repete. Os testes só vêm depois do ensino.</p>
          <Session initial={steps} onFinish={() => { finishWarmup(); setDone(true); }} />
        </>
      )}
    </Shell>
  );
}
