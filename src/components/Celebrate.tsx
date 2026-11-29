import { Link } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Confetti } from "@/components/Confetti";
import { vibrate } from "@/lib/celebration";
import { cheer } from "@/lib/warmth";
import { Mentor } from "@/components/Mentor";
import { mentorLine } from "@/lib/mentor";
import { WhatsAppShare } from "@/components/WhatsAppShare";

/** End-of-win celebration with a warm invitation to take one more short step. */
export function Celebrate({ emoji = "🎉", title, stats, children, seed = 0 }: { emoji?: string; title: string; stats: { label: string; value: string }[]; children?: ReactNode; seed?: number }) {
  const line = mentorLine("win", seed);
  useEffect(() => { vibrate("triumph"); }, []);
  return (
    <div data-guided-practice="true" className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <Confetti />
      <Mentor crop="full" celebrating message={line.pt} say={line.pt} />
      <span className="animate-flame-pop text-5xl" aria-hidden="true">{emoji}</span>
      <h2 className="font-display text-3xl font-bold">{title}</h2>
      <p className="font-semibold text-primary">{cheer(seed)}</p>
      <div className="grid w-full max-w-sm grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl bg-secondary p-3"><b className="block font-display text-2xl">{s.value}</b><span className="text-xs text-muted-foreground">{s.label}</span></div>
        ))}
      </div>
      {children}
      <WhatsAppShare achievement={title} />
      <Link to="/jogos" className="w-full max-w-sm animate-cta-pulse rounded-2xl bg-accent py-4 font-display text-lg font-bold text-accent-foreground shadow-[var(--shadow-pop)]">
        ⚡ Mais 60 segundos! Estás a voar
      </Link>
    </div>
  );
}
