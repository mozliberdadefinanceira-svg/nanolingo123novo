import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { RotateCcw, X } from "lucide-react";
import { Celebrate } from "@/components/Celebrate";
import { sfx } from "@/lib/speech";
import { formatSpoken } from "@/lib/warmth";
import { Shell } from "@/components/Shell";
import { Session, lessonSteps, type SessionResult } from "@/components/Session";
import { LEVELS, topicLabel, type Word } from "@/lib/content";
import { scheduleReview, spokenToday, update, useProgress, topicUnlocked } from "@/lib/progress";
import { getPersonalItems, selectPersonalItems } from "@/lib/personal";
import { focusWords, injectFocus } from "@/lib/focus";
import { useQuery } from "@tanstack/react-query";
import { getMyPlan } from "@/lib/plans.functions";
import { planAllows, requiredPlan } from "@/lib/plans";
import { PlanLock } from "@/components/PlanLock";

const topicById = (id: string) => LEVELS.flatMap((level) => level.topics).find((topic) => topic.id === id);

export const Route = createFileRoute("/_authenticated/licao/$id")({
  head: ({ params }) => {
    const topic = topicById(params.id);
    const title = topic ? topicLabel(topic) : "Tema";
    return { meta: [
      { title: `${title} — NanoLingo` },
      { name: "description", content: "Ouve, repete e diz o significado: um tema curto de inglês americano por voz." },
      { property: "og:title", content: `${title} — NanoLingo` },
      { property: "og:description", content: "Um tema prático de inglês americano por voz." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] };
  },
  component: Lesson,
});

function Lesson() {
  const { id } = Route.useParams();
  const p = useProgress();
  const nav = useNavigate();
  const topic = topicById(id);
  const [steps] = useState(() => topic
    ? lessonSteps(injectFocus([...topic.words, ...selectPersonalItems(getPersonalItems(), 2)], focusWords(p), 2), topic.combos)
    : []);
  const [done, setDone] = useState<SessionResult | null>(null);
  const plan = useQuery({ queryKey: ["my-plan"], queryFn: () => getMyPlan(), staleTime: 60000 });
  if (!topic) return <Shell><p>Tema não encontrado.</p></Shell>;
  if (plan.isPending) return <Shell><p role="status" className="p-8 text-center text-muted-foreground">A verificar o teu plano…</p></Shell>;
  const need = requiredPlan(id);
  if (need !== "free" && !planAllows(plan.data ?? "free", id)) return <PlanLock need={need} title={`${topic.emoji} ${topicLabel(topic)}`} />;
  if (!topicUnlocked(p, id)) return <Shell><p>Este tema ainda está fechado.</p><Link to="/" className="text-primary underline">Voltar</Link></Shell>;

  const allWords = [...topic.words, ...getPersonalItems(), ...focusWords(p)];
  const wordsFor = (ids: string[]) => ids.map((wordId) => allWords.find((word) => word.id === wordId)).filter((word): word is Word => !!word);
  const unlock = () => update((q) => ({ ...q, topicsDone: q.topicsDone.includes(id) ? q.topicsDone : [...q.topicsDone, id] }));

  return (
    <Shell nav={false} fullScreen={!done}>
      <div className="mb-2 flex h-7 shrink-0 items-center gap-3">
        <Link to="/" aria-label="Sair"><X /></Link>
        <h1 className="font-display text-lg font-bold">{topic.emoji} {topicLabel(topic)}</h1>
      </div>

      {done ? (
        <Celebrate emoji={done.struggledIds.length === 0 ? "🏆" : "💪"} seed={done.correct}
          title={done.struggledIds.length === 0 ? "Tema conquistado!" : "Tema concluído, com garra!"}
          stats={[{ label: "acertos", value: String(done.correct) }, { label: "XP hoje", value: `+${done.correct * 10}` }, { label: "falado hoje", value: formatSpoken(spokenToday(p)) }]}>
          {topic.homework && <p className="w-full max-w-sm rounded-2xl border-2 border-primary/40 bg-primary/10 px-4 py-3 text-left text-sm"><span className="font-bold">📝 Missão prática</span><br />{topic.homework}</p>}
          <p className="text-muted-foreground">O próximo tema já está aberto para ti.</p>
          {done.struggledIds.length > 0 && (
            <>
              <p className="text-sm text-muted-foreground">Guardámos estas com carinho para uma revisão suave:</p>
              <div className="flex flex-wrap justify-center gap-2">
                {wordsFor(done.struggledIds).map((word) => <span key={word.id} className="rounded-full bg-secondary px-3 py-1 text-sm font-bold text-secondary-foreground">{word.en}</span>)}
              </div>
              <Link to="/revisao" className="flex w-full max-w-sm items-center justify-center gap-2 rounded-2xl border-2 border-primary py-3 font-bold text-primary">
                <RotateCcw className="h-5 w-5" />Rever agora (opcional)
              </Link>
            </>
          )}
          <button onClick={() => nav({ to: "/" })} className="w-full max-w-sm rounded-2xl bg-primary py-4 font-bold text-primary-foreground">Continuar a trilha</button>
        </Celebrate>
      ) : (
        <Session handsFree compact initial={steps} onFinish={(result) => {
          sfx("win");
          setDone(result);
          unlock();
          scheduleReview(result.struggledIds);
        }} />
      )}
    </Shell>
  );
}
