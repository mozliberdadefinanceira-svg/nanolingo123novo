import { BookOpen } from "lucide-react";
import { explanations } from "@/lib/explain";

/** Short "why" notes about the phrase, built from local rules only. */
export function WhyBox({ en, heard }: { en: string; heard?: string | undefined }) {
  const notes = explanations(en, heard);
  if (!notes.length) return null;
  return (
    <div className="mt-3 rounded-2xl border border-primary/20 bg-card/80 p-3 text-left" aria-label="Porquê">
      <p className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-primary"><BookOpen className="h-4 w-4" />Porquê?</p>
      {notes.map((n) => <p key={n} className="mt-1 text-sm">{n}</p>)}
    </div>
  );
}
