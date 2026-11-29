import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { X, Timer } from "lucide-react";
import { Shell } from "@/components/Shell";
import { Session, drillSteps, step, type Step } from "@/components/Session";
import { LEVELS, levelWords, shuffle, T, gradeName } from "@/lib/content";
import { update, useProgress, levelUnlocked, statusOf, PASS_RATE, checkpointDone } from "@/lib/progress";
import { focusWords, injectFocus, resolveWord } from "@/lib/focus";
import type { Word } from "@/lib/content";
import { WhatsAppShare } from "@/components/WhatsAppShare";

export const Route = createFileRoute("/_authenticated/exame/$level")({
  head: ({ params }) => ({ meta: [
    { title: `Exame da etapa ${params.level} — NanoLingo` },
    { name: "description", content: "Exame final contra o cronómetro, sem ajuda, para abrir o próxima etapa." },
    { property: "og:title", content: `Exame da etapa ${params.level} — NanoLingo` },
    { property: "og:description", content: "Exame final por voz contra o cronómetro." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ]}),
  component: Exam,
});

type Phase = "intro" | "cleanup" | "exam" | "passed" | "failed" | "recovery";

function Exam() {
  const n = Number(Route.useParams().level);
  const p = useProgress();
  const words = levelWords(n);
  const [phase, setPhase] = useState<Phase>("intro");
  const [steps, setSteps] = useState<Step[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const allTopicsDone = LEVELS.find((l) => l.n === n)?.topics.every((t) => p.topicsDone.includes(t.id));
  const weak = words.filter((w) => statusOf(p, w.id) !== "green");

  const startExam = () => {
    // Cumulative: mostly this class, plus earlier classes and pinned difficult words.
    const earlier = LEVELS.filter((l) => l.n < n).flatMap((l) => levelWords(l.n));
    const base = [...shuffle(words).slice(0, earlier.length ? 9 : 12), ...shuffle(earlier).slice(0, 3)];
    setSteps(shuffle(injectFocus(base, focusWords(p), 3)).map((w) => step(Math.random() > 0.5 ? "listen" : "inverted", w)));
    setPhase("exam");
  };

  if (!levelUnlocked(p, n) || !words.length) return <Shell><p>Exame indisponível.</p><Link to="/" className="text-primary underline">Voltar</Link></Shell>;

  return (
    <Shell nav={false}>
      <div className="mb-4 flex items-center gap-3">
        <Link to="/" aria-label="Sair"><X /></Link>
        <h1 className="font-display text-lg font-bold">Exame · {gradeName(n, p.locale)}</h1>
      </div>

      {phase === "intro" && (
        <Center emoji="🏆" title="Exame final">
          {!allTopicsDone || !checkpointDone(p, n, "final") ? <p>Conclui os temas e a avaliação final da {gradeName(n, p.locale)} primeiro.</p> : weak.length ? (
            <>
              <p>Antes do exame, uma limpeza rápida: {weak.length} expressão(ões) ainda não estão 🟢 dominadas.</p>
              <Btn onClick={() => { setSteps(drillSteps(weak)); setPhase("cleanup"); }}>Começar limpeza</Btn>
            </>
          ) : (
            <>
              <p className="flex items-center justify-center gap-1"><Timer className="h-4 w-4" />12 segundos por pergunta, sem ajuda. Precisas de {PASS_RATE * 100}%.</p>
              <Link to="/resumo/$level" params={{ level: String(n) }} className="text-sm font-semibold text-primary">📖 Rever o resumo antes</Link>
              <Btn onClick={startExam}>Começar exame</Btn>
            </>
          )}
        </Center>
      )}

      {(phase === "cleanup" || phase === "recovery") && (
        <Session key={phase + steps[0]?.key} initial={steps} onFinish={() => setPhase("intro")} />
      )}

      {phase === "exam" && (
        <Session key={"exam" + steps[0]?.key} initial={steps} allowHelp={false} requeue={false} timer={12} onFinish={(r) => {
          const pct = r.correct / r.total;
          setScore(pct); setErrors(r.wrongIds);
          if (pct >= PASS_RATE) {
            update((q) => ({ ...q, xp: q.xp + 100, examsPassed: q.examsPassed.includes(n) ? q.examsPassed : [...q.examsPassed, n] }));
            setPhase("passed");
          } else setPhase("failed");
        }} />
      )}

      {phase === "passed" && (
        <Center emoji="🥳" title="Aprovado!">
          <p>{Math.round(score * 100)}% de acerto. {n < LEVELS.length ? `A ${gradeName(n + 1, p.locale)} está aberta.` : "Completaste a trilha: agora é praticar com o mundo real!"} +100 XP</p>
          <Link to="/" className="w-full max-w-sm rounded-2xl bg-primary py-4 font-bold text-primary-foreground">Ver próxima etapa</Link>
          <WhatsAppShare achievement={`Passei no exame da ${gradeName(n, p.locale)}`} />
        </Center>
      )}

      {phase === "failed" && (
        <Center emoji="💪" title={`${T[p.locale].fail} — e está tudo bem!`}>
          <p>Fizeste {Math.round(score * 100)}%. Cada erro é um passo. Vamos treinar só estas e tentar de novo:</p>
          <p className="font-semibold">{errors.map((id) => resolveWord(id)?.en ?? id).join(" · ")}</p>
          <Btn onClick={() => { setSteps(drillSteps(errors.map(resolveWord).filter((w): w is Word => !!w))); setPhase("recovery"); }}>Treino de recuperação</Btn>
        </Center>
      )}
    </Shell>
  );
}

function Center({ emoji, title, children }: { emoji: string; title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <div className="text-7xl">{emoji}</div>
      <h2 className="font-display text-3xl font-bold">{title}</h2>
      <div className="flex w-full flex-col items-center gap-4 text-muted-foreground">{children}</div>
    </div>
  );
}
function Btn(props: { onClick: () => void; children: React.ReactNode }) {
  return <button onClick={props.onClick} className="w-full max-w-sm rounded-2xl bg-primary py-4 font-bold text-primary-foreground">{props.children}</button>;
}
