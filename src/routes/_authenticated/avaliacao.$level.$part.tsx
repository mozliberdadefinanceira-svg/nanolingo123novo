import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { BookOpen, RotateCcw, X } from "lucide-react";
import { Shell } from "@/components/Shell";
import { Session, drillSteps, type SessionResult } from "@/components/Session";
import { gradeName, shuffle } from "@/lib/content";
import { checkpointTopics, checkpointUnlocked, markCheckpoint, scheduleReview, useProgress, readProgress, type Checkpoint } from "@/lib/progress";
import { focusWords, injectFocus, resolveWord } from "@/lib/focus";
import type { Word } from "@/lib/content";

export const Route = createFileRoute("/_authenticated/avaliacao/$level/$part")({
  head: ({ params }) => {
    const title = `${params.part === "meio" ? "Avaliação intermédia" : "Avaliação final"} — NanoLingo`;
    return { meta: [
      { title },
      { name: "description", content: "Uma rodada prática por voz com o que aprendeste nesta classe." },
      { property: "og:title", content: title },
      { property: "og:description", content: "Avaliação prática por voz, sem pressão." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] };
  },
  component: Assessment,
});

/** Final: weighted toward recent (second-half) topics, with some of the first half. */
function pickWords(n: number, part: Checkpoint) {
  const all = checkpointTopics(n, part);
  if (part === "meio") return shuffle(all.flatMap((t) => t.words)).slice(0, 6);
  const half = checkpointTopics(n, "meio").length;
  const recent = all.slice(half).flatMap((t) => t.words), early = all.slice(0, half).flatMap((t) => t.words);
  return [...shuffle(recent).slice(0, 5), ...shuffle(early).slice(0, 3)];
}

function Assessment() {
  const { level, part: raw } = Route.useParams();
  const n = Number(level);
  const part: Checkpoint = raw === "final" ? "final" : "meio";
  const p = useProgress();
  const nav = useNavigate();
  const [steps] = useState(() => drillSteps(injectFocus(pickWords(n, part), focusWords(readProgress()), 2)));
  const [done, setDone] = useState<SessionResult | null>(null);
  const [drill, setDrill] = useState<Word[] | null>(null);
  const [drillDone, setDrillDone] = useState(false);
  const title = part === "meio" ? "Avaliação intermédia" : "Avaliação final";

  if (!checkpointUnlocked(p, n, part)) return <Shell><p>Conclui os temas anteriores para abrir esta avaliação.</p><Link to="/" className="text-primary underline">Voltar</Link></Shell>;

  return (
    <Shell nav={false}>
      <div className="mb-4 flex items-center gap-3">
        <Link to="/" aria-label="Sair"><X /></Link>
        <h1 className="font-display text-lg font-bold">{title} · {gradeName(n, p.locale)}</h1>
      </div>
      {drill ? (drillDone ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <div className="text-7xl">🌟</div>
          <h2 className="font-display text-3xl font-bold">Dúvidas treinadas!</h2>
          <p className="text-muted-foreground">Não precisas de refazer a avaliação toda.</p>
          <button onClick={() => nav({ to: "/" })} className="w-full max-w-sm rounded-2xl bg-primary py-4 font-bold text-primary-foreground">Continuar</button>
        </div>
      ) : (
        <Session key="drill" initial={drillSteps(drill)} supportive onFinish={() => setDrillDone(true)} />
      )) : done ? (() => {
        const doubts = [...new Set([...done.wrongIds, ...done.struggledIds])].map(resolveWord).filter((w): w is Word => !!w);
        return (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <div className="text-7xl">{doubts.length ? "💪" : "🌟"}</div>
          <h2 className="font-display text-3xl font-bold">Avaliação feita!</h2>
          <p className="text-muted-foreground">{done.correct} de {done.total} certas. {doubts.length ? "Estas geraram dúvida:" : "Excelente consolidação!"} +30 XP</p>
          {doubts.length > 0 && <>
            <div className="flex flex-wrap justify-center gap-2">{doubts.map((w) => <span key={w.id} className="rounded-full bg-secondary px-3 py-1 text-sm font-bold text-secondary-foreground">{w.en}</span>)}</div>
            <button onClick={() => setDrill(doubts)} className="flex w-full max-w-sm items-center justify-center gap-2 rounded-2xl border-2 border-primary py-3 font-bold text-primary"><RotateCcw className="h-5 w-5" />Mini-treino só destas</button>
          </>}
          <p className="text-sm text-muted-foreground">{part === "meio" ? "Segue para os próximos temas." : "O exame oficial da classe está à tua espera."}</p>
          <button onClick={() => nav({ to: "/" })} className="w-full max-w-sm rounded-2xl bg-primary py-4 font-bold text-primary-foreground">Continuar</button>
        </div>
        );
      })() : (
        <>
          <Link to="/resumo/$level" params={{ level }} className="mb-3 flex items-center justify-center gap-2 text-sm font-semibold text-primary"><BookOpen className="h-4 w-4" />Rever o resumo da classe</Link>
          <Session initial={steps} supportive onFinish={(r) => { setDone(r); markCheckpoint(n, part); scheduleReview([...r.wrongIds, ...r.struggledIds]); }} />
        </>
      )}
    </Shell>
  );
}
