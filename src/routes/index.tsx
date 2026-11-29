import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { signedInUserId } from "@/lib/cloud-sync";
import { formatSpoken } from "@/lib/warmth";
import { useEffect, useState } from "react";
import { ChevronDown, Flame, Lock, Play, RotateCcw, Trophy, Volume2, X } from "lucide-react";
import { Shell, Dot } from "@/components/Shell";
import { WordVisual } from "@/components/WordVisual";
import { LEVELS, levelWords, ptOf, gradeName, topicLabel } from "@/lib/content";
import { useProgress, update, readProgress, spokenToday, levelUnlocked, topicUnlocked, levelMastery, statusOf, checkpointTopics, checkpointUnlocked, checkpointDone, type Checkpoint } from "@/lib/progress";
import { ClipboardCheck } from "lucide-react";
import { dailyPersonalItems, dismissWarmup, getPersonalItems, warmupDue } from "@/lib/personal";
import { pronunciationGuide } from "@/lib/pronunciation";
import { speak } from "@/lib/speech";
import { Mentor } from "@/components/Mentor";
import { Greeting } from "@/components/Greeting";
import { mentorLine } from "@/lib/mentor";
import { AudioInstruction } from "@/components/AudioInstruction";
import { Button } from "@/components/ui/button";
import { WhatsAppShare } from "@/components/WhatsAppShare";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "NanoLingo — Do zero à conversa em inglês" },
    { name: "description", content: "Uma trilha completa de inglês americano: 10 classes ou séries, 60 temas por voz, da primeira palavra aos filmes sem legendas." },
    { property: "og:title", content: "NanoLingo — Do zero à conversa em inglês" },
    { property: "og:description", content: "Aprende inglês americano com a tua voz e chega às conversas e aos filmes." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  ssr: false,
  beforeLoad: async () => {
    if (!(await signedInUserId())) throw redirect({ to: "/auth" });
  },
  component: Home,
});

function Home() {
  const p = useProgress();
  const [showWarmup, setShowWarmup] = useState(false);
  const [showClasses, setShowClasses] = useState(false);
  useEffect(() => {
    const q = readProgress();
    setShowWarmup((q.topicsDone.length > 0 || Object.keys(q.words).length > 0) && warmupDue());
  }, []);
  const allTopics = LEVELS.flatMap((l) => l.topics);
  const current = allTopics.find((t) => topicUnlocked(p, t.id) && !p.topicsDone.includes(t.id));
  const nextExam = LEVELS.find((l) => levelUnlocked(p, l.n) && !p.examsPassed.includes(l.n))?.n;
  const activeLevel = current ? LEVELS.find((l) => l.topics.some((t) => t.id === current.id))?.n : nextExam;
  const firstLesson = p.topicsDone.length === 0 && Object.keys(p.words).length === 0;
  const review = Object.entries(p.words).filter(([, s]) => s.status === "red").length;
  const finished = !current && !nextExam;

  return (
    <Shell>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold text-primary">NanoLingo</h1>
          <p className="text-xs font-semibold text-muted-foreground">Do zero à vida real · inglês americano</p>
        </div>
        <div className="flex items-center gap-2 text-sm font-bold">
          <span className="rounded-full bg-accent/15 px-3 py-1">🔥 {p.streakDays}</span>
          <WhatsAppShare compact />
          <span className="rounded-full bg-secondary px-3 py-1">⭐ {p.xp} XP</span>
        </div>
      </header>

      <section className="mb-6 border-y-2 border-primary/30 py-6">
        <p className="text-sm font-bold text-primary">{firstLesson ? "Comece por aqui" : `Classe ${activeLevel ?? 10} · O teu próximo passo`}</p>
        <h2 className="mt-1 font-display text-2xl font-bold leading-tight">
          {current ? `${current.emoji} ${topicLabel(current)}` : finished ? "Trilha concluída!" : "Hora do exame!"}
        </h2>
        <p className="mt-1 text-sm opacity-90">
          {current ? `${current.words.length} expressões + objetos pessoais · ~5 min` : finished ? "Já tens as ferramentas para continuar a praticar com o mundo real." : "Mostra o que aprendeste e abre a próxima etapa."}
          {review > 0 && ` · ${review} para rever`}
        </p>
        {current ? (
          <Button asChild className="mt-4 h-auto w-full whitespace-normal py-4 text-base font-bold"><Link to="/licao/$id" params={{ id: current.id }}>
            <Play className="h-5 w-5" /> {firstLesson ? "Começar minha 1ª lição" : "Continuar a próxima lição"}
          </Link></Button>
        ) : finished ? (
          <Link to="/jogos" className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-card px-5 py-3 font-bold text-primary">
            <Play className="h-5 w-5" /> Praticar nos jogos
          </Link>
        ) : (
          <Link to="/exame/$level" params={{ level: String(nextExam) }} className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-card px-5 py-3 font-bold text-primary">
            <Trophy className="h-5 w-5" /> Ir ao exame
          </Link>
        )}
      </section>

      {p.streakDays >= 2 && p.streakCelebrated !== p.streakDays ? (() => { const line = mentorLine("streak", p.streakDays); return (
        <div role="status" className="mb-4 border-y border-accent/40 py-4 text-center">
          <Mentor crop="full" celebrating message={`🔥 ${p.streakDays} ${line.pt}`} say={`${p.streakDays} ${line.pt}`} />
          <Button onClick={() => update((q) => ({ ...q, streakCelebrated: q.streakDays }))} className="mt-2 w-full">Obrigado, NanoLingo!</Button>
        </div>); })() : <Greeting />}

      <div className="mb-6 flex items-center gap-3 border-y border-accent/30 py-4">
        <span className="text-3xl">🎙️</span>
        <span className="flex-1"><b className="block font-display text-lg">{formatSpoken(spokenToday(p))} a falar inglês hoje</b>
          <span className="text-sm text-muted-foreground">{spokenToday(p) > 0 ? "Que orgulho! Cada segundo em voz alta conta." : "Diz a primeira palavra do dia — estamos contigo."}</span></span>
      </div>

      {review > 0 && (
        <Link to="/revisao" className="mb-8 flex items-center gap-3 rounded-3xl border-2 border-destructive/40 bg-card p-4">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-destructive/10 text-destructive"><RotateCcw className="h-5 w-5" /></span>
          <span className="flex-1"><b className="block font-display text-lg">Limpar erros</b><span className="text-sm text-muted-foreground">{review} {review === 1 ? "palavra" : "palavras"} para rever hoje · erros e revisão espaçada</span></span>
          <Play className="h-5 w-5 text-primary" />
        </Link>
      )}

      <Link to="/dialogos" className="mb-8 flex items-center gap-3 rounded-3xl border-2 border-primary/30 bg-card p-4">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-2xl">💬</span>
        <span className="flex-1"><b className="block font-display text-lg">Modo Diálogo</b><span className="text-sm text-muted-foreground">Conversas reais: café, hotel, aeroporto, rua · {(p.dialogs ?? []).length}/4 feitas</span></span>
        <Play className="h-5 w-5 text-primary" />
      </Link>
      <Link to="/voz" className="mb-6 flex items-center gap-3 border-y border-border py-4"><span className="text-2xl" aria-hidden="true">🎙️</span><span className="min-w-0"><b className="block font-display text-lg">Cápsula da Minha Voz</b><span className="text-sm text-muted-foreground">A tua primeira tentativa e a voz de agora</span></span></Link>

      <div className="mb-5">
        <Button variant="outline" onClick={() => setShowClasses(!showClasses)} aria-expanded={showClasses} aria-controls="classes-list" className="h-auto w-full whitespace-normal py-3"><ChevronDown className={showClasses ? "rotate-180" : ""} />{showClasses ? "Recolher Classes e temas" : "Ver todas as Classes e temas"}</Button>
        <h2 className="mt-5 font-display text-2xl font-bold">{showClasses ? "Todas as Classes" : `A tua Classe ${activeLevel ?? 10}`}</h2>
        {showClasses && <p className="text-sm text-muted-foreground">10 Classes · 60 temas · 360 expressões úteis.</p>}
      </div>

      <div id="classes-list">{LEVELS.filter((l) => showClasses || l.n === (activeLevel ?? 10)).map((l) => {
        const open = levelUnlocked(p, l.n);
        const mastery = levelMastery(p, l.n);
        return (
          <details key={l.n} className="group mb-4 overflow-hidden rounded-3xl border-2 border-border bg-card">
            <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl font-display text-lg font-bold ${open ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                {open ? l.n : <Lock className="h-4 w-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold uppercase tracking-wide text-primary">{gradeName(l.n, p.locale)} · {l.stage}</span>
                <span className="block font-display text-lg font-bold leading-tight">{l.title}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{l.topics.length} temas · {levelWords(l.n).length} expressões{open && mastery > 0 ? ` · ${Math.round(mastery * 100)}% dominado` : ""}</span>
              </span>
              <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <div className="border-t border-border px-3 pb-3 pt-3">
              <p className="mb-3 px-1 text-sm text-muted-foreground">{l.goal}</p>
              <Link to="/resumo/$level" params={{ level: String(l.n) }} className="mb-4 ml-1 inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-sm font-bold text-secondary-foreground">📖 Resumo da {gradeName(l.n, p.locale)}</Link>
              {!open && <p className="mb-3 rounded-2xl bg-muted px-3 py-2 text-xs font-semibold text-muted-foreground">Passa no exame da {gradeName(l.n - 1, p.locale)} para praticar estes temas.</p>}
              <div className="space-y-2">
                {l.topics.map((t) => {
                  const tOpen = topicUnlocked(p, t.id);
                  const inner = (
                    <div className={`flex items-center gap-3 rounded-2xl border-2 p-3 ${tOpen ? "border-border bg-card" : "border-transparent bg-muted/60"}`}>
                      <span className="text-2xl">{t.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">{topicLabel(t)}</p>
                        <p className="line-clamp-2 text-xs text-muted-foreground">{open ? t.words.map((word) => ptOf(word, p.locale)).join(" · ") : `${t.words.length} expressões para praticar`}</p>
                      </div>
                      {tOpen ? <span className="flex max-w-12 flex-wrap justify-end gap-0.5 text-xs">{t.words.map((word) => <Dot key={word.id} s={statusOf(p, word.id)} />)}</span> : <Lock className="h-4 w-4 shrink-0 text-muted-foreground" />}
                    </div>
                  );
                  const mid = checkpointTopics(l.n, "meio").length - 1;
                  const tile = tOpen ? <Link key={t.id} to="/licao/$id" params={{ id: t.id }}>{inner}</Link> : <div key={t.id}>{inner}</div>;
                  const idx = l.topics.indexOf(t);
                  if (idx === mid) return [tile, <CheckpointTile key={`${l.n}-meio`} n={l.n} part="meio" />];
                  if (idx === l.topics.length - 1) return [tile, <CheckpointTile key={`${l.n}-final`} n={l.n} part="final" />];
                  return tile;
                })}
                {open ? (
                  <Link to="/exame/$level" params={{ level: String(l.n) }} className={`flex items-center gap-3 rounded-2xl border-2 border-dashed p-4 font-bold ${p.examsPassed.includes(l.n) ? "border-success text-success" : "border-primary text-primary"}`}>
                    <Trophy className="h-5 w-5" /> {p.examsPassed.includes(l.n) ? "Exame aprovado ✓" : `Exame da ${gradeName(l.n, p.locale)} · 12 perguntas`}
                  </Link>
                ) : (
                  <div className="flex items-center gap-3 p-3 text-sm font-semibold text-muted-foreground"><Trophy className="h-5 w-5" /> Exame de desbloqueio no fim da {gradeName(l.n, p.locale)}</div>
                )}
              </div>
            </div>
          </details>
        );
      })}</div>
      {showWarmup && <WarmupCard onDismiss={() => { dismissWarmup(); setShowWarmup(false); }} />}
    </Shell>
  );
}

function WarmupCard({ onDismiss }: { onDismiss: () => void }) {
  const p = useProgress();
  const items = dailyPersonalItems(getPersonalItems());
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-background/95 px-5 py-8" role="dialog" aria-modal="true" aria-labelledby="warmup-title">
      <div className="mx-auto max-w-md rounded-3xl border-2 border-primary/25 bg-card p-5 shadow-[var(--shadow-pop)]">
        <div className="flex items-start justify-between gap-3">
          <div><p className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-primary"><Flame className="h-5 w-5" />1 minuto</p><h2 id="warmup-title" className="mt-1 font-display text-3xl font-bold">Aquecimento do Dia</h2></div>
          <button onClick={onDismiss} aria-label="Deixar para depois" className="rounded-full bg-muted p-2 text-muted-foreground"><X className="h-5 w-5" /></button>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Primeiro aprende e repete; só depois vêm os testes.</p>
        <AudioInstruction firstVisitKey="warmup-intro" text="Este é o aquecimento do dia. Toca em Começar aquecimento para ouvir e repetir os teus objetos. Se preferires seguir para a trilha, toca em Deixar para depois." />
        <div className="mt-4 space-y-3">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-3 rounded-2xl bg-secondary p-3 text-secondary-foreground">
              <WordVisual word={item} size="small" />
              <div className="min-w-0 flex-1"><p className="font-display text-xl font-bold">{item.en}</p><p className="text-sm">{ptOf(item, p.locale)}</p><p className="text-xs font-bold text-primary">{pronunciationGuide(item.en)}</p></div>
              <button onClick={() => speak(item.en)} aria-label={`Ouvir ${item.en}`} className="grid h-11 w-11 place-items-center rounded-full bg-primary text-primary-foreground"><Volume2 className="h-5 w-5" /></button>
            </div>
          ))}
        </div>
        <Link to="/aquecimento" className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-bold text-primary-foreground"><Flame className="h-5 w-5" />Começar aquecimento</Link>
        <button onClick={onDismiss} className="mt-3 w-full text-sm font-semibold text-muted-foreground">Deixar para depois</button>
      </div>
    </div>
  );
}

function CheckpointTile({ n, part }: { n: number; part: Checkpoint }) {
  const p = useProgress();
  const open = checkpointUnlocked(p, n, part);
  const done = checkpointDone(p, n, part);
  const title = part === "meio" ? "Avaliação intermédia" : "Avaliação final da classe";
  const sub = done ? "Feita ✓ · podes repetir quando quiseres" : open ? (part === "meio" ? "Prática com tudo até aqui" : "Consolida a classe antes do exame") : "Abre quando concluíres os temas acima";
  const inner = (
    <div className={`flex items-center gap-3 rounded-2xl border-2 p-3 ${done ? "border-success/50 bg-success/5" : open ? "border-accent/60 bg-accent/10" : "border-transparent bg-muted/60"}`}>
      <ClipboardCheck className={`h-6 w-6 ${done ? "text-success" : open ? "text-accent" : "text-muted-foreground"}`} />
      <div className="flex-1"><p className="font-bold">{title}</p><p className="text-xs text-muted-foreground">{sub}</p></div>
      {!open && <Lock className="h-4 w-4 text-muted-foreground" />}
    </div>
  );
  return open ? <Link to="/avaliacao/$level/$part" params={{ level: String(n), part }}>{inner}</Link> : inner;
}
