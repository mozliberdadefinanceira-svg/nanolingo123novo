import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Snail, Volume2, X } from "lucide-react";
import { Shell } from "@/components/Shell";
import { PronunciationGuide } from "@/components/PronunciationGuide";
import { LEVELS, gradeName, ptOf, topicLabel, type Word } from "@/lib/content";
import { useProgress } from "@/lib/progress";
import { pronunciationGuide } from "@/lib/pronunciation";
import { speak } from "@/lib/speech";

export const Route = createFileRoute("/_authenticated/resumo/$level")({
  head: ({ params }) => ({ meta: [
    { title: `Resumo da etapa ${params.level} — NanoLingo` },
    { name: "description", content: "Guia prático de revisão: todas as expressões da classe com áudio, tradução e pronúncia." },
    { property: "og:title", content: `Resumo da etapa ${params.level} — NanoLingo` },
    { property: "og:description", content: "Revê as expressões-chave antes das avaliações e do exame." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Summary,
});

function Summary() {
  const n = Number(Route.useParams().level);
  const p = useProgress();
  const level = LEVELS.find((l) => l.n === n);
  const [openId, setOpenId] = useState<string | null>(null);
  if (!level) return <Shell><p>Classe não encontrada.</p><Link to="/" className="text-primary underline">Voltar</Link></Shell>;

  return (
    <Shell>
      <div className="mb-4 flex items-center gap-3">
        <Link to="/" aria-label="Voltar"><X /></Link>
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-primary">Guia prático de revisão</p>
          <h1 className="font-display text-2xl font-bold">Resumo da {gradeName(n, p.locale)}</h1>
        </div>
      </div>
      <p className="mb-5 text-sm text-muted-foreground">Toca numa expressão para ouvir e ver a pronúncia. {level.title}.</p>
      {level.topics.map((t) => (
        <section key={t.id} className="mb-5">
          <h2 className="mb-2 font-display text-lg font-bold">{t.emoji} {topicLabel(t)}</h2>
          <div className="space-y-2">
            {t.words.map((w) => <Item key={w.id} w={w} open={openId === w.id} onToggle={() => { setOpenId(openId === w.id ? null : w.id); if (openId !== w.id) speak(w.en); }} pt={ptOf(w, p.locale)} />)}
          </div>
        </section>
      ))}
    </Shell>
  );
}

function Item({ w, pt, open, onToggle }: { w: Word; pt: string; open: boolean; onToggle: () => void }) {
  return (
    <div className="rounded-2xl border-2 border-border bg-card p-3">
      <div className="flex items-center gap-2">
        <button onClick={onToggle} aria-expanded={open} className="min-w-0 flex-1 text-left">
          <p className="font-display text-lg font-bold leading-tight">{w.en}</p>
          <p className="text-sm text-muted-foreground">{pt} · <span className="font-semibold text-primary">{pronunciationGuide(w.en)}</span></p>
        </button>
        <button onClick={() => speak(w.en)} aria-label={`Ouvir ${w.en}`} className="grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground"><Volume2 className="h-5 w-5" /></button>
        <button onClick={() => speak(w.en, { slow: true })} aria-label={`Ouvir ${w.en} devagar`} className="grid h-10 w-10 place-items-center rounded-full bg-secondary text-secondary-foreground"><Snail className="h-5 w-5" /></button>
      </div>
      {open && <div className="mt-3"><PronunciationGuide text={w.en} /></div>}
    </div>
  );
}
