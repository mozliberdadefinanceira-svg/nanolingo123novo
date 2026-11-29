import { useEffect, useRef, useState } from "react";
import { Pause, Volume2, X } from "lucide-react";
import { Mentor } from "@/components/Mentor";
import { Button } from "@/components/ui/button";
import { readProgress, reviewIds, spokenToday, today, update, useProgress } from "@/lib/progress";
import { awayDays, greetingKind, greetingText, type GreetingKind } from "@/lib/greeting";
import { cancelSpeech, speakSequence, speechLang } from "@/lib/speech";
import { guidanceVoiceOn } from "@/lib/guidance";
import { supabase } from "@/integrations/supabase/client";

/** NanoLingo greets once a day: the same text in its speech bubble and out loud. */
export function Greeting() {
  const p = useProgress();
  const [kind, setKind] = useState<GreetingKind | null>(null);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const stop = useRef<() => void>(() => {});
  const lang = speechLang("pt", p.locale);

  useEffect(() => {
    const q = readProgress();
    const day = today();
    const k = greetingKind(q, day);
    if (!k) return;
    let cancelled = false;
    (async () => {
      const { data: auth } = await supabase.auth.getSession();
      const id = auth.session?.user.id;
      const { data } = id ? await supabase.from("profiles").select("name").eq("id", id).maybeSingle() : { data: null };
      if (cancelled) return;
      const first = (data?.name ?? "").split(" ")[0] ?? "";
      setName(first);
      setText(greetingText(k, { name: first, streakDays: q.streakDays, spokenMinutes: Math.floor(spokenToday(q) / 60), review: reviewIds(q).length, awayDays: awayDays(q, day) }));
      setKind(k);
      update((x) => ({ ...x, greetedDay: day }));
    })();
    return () => { cancelled = true; };
  }, []);

  const play = () => { stop.current(); stop.current = speakSequence([{ text, lang }]); };
  useEffect(() => {
    if (!kind || !text || !guidanceVoiceOn(p)) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const begin = () => { window.removeEventListener("pointerdown", begin); timer = setTimeout(play, 300); };
    // Phones only allow speech after a first tap.
    if (navigator.userActivation?.hasBeenActive) begin(); else window.addEventListener("pointerdown", begin, { once: true });
    return () => { clearTimeout(timer); window.removeEventListener("pointerdown", begin); stop.current(); };
  }, [kind, text]);

  if (!kind) return <Mentor />;
  return (
    <div role="status" data-greeting={kind} className="relative mb-4 rounded-3xl border-2 border-primary/25 bg-card p-3 shadow-[var(--shadow-pop)]">
      <Mentor crop={kind === "first" ? "full" : "half"} emotion={kind === "away" ? "support" : "success"} message={text} />
      <div className="mt-1 flex justify-end gap-1">
        <Button variant="ghost" size="sm" aria-label="Pausar saudação" onClick={() => { stop.current(); cancelSpeech(); }}><Pause className="h-4 w-4" />Pausar</Button>
        <Button variant="ghost" size="sm" aria-label="Ouvir saudação" onClick={play}><Volume2 className="h-4 w-4" />Ouvir</Button>
        <Button variant="ghost" size="sm" aria-label="Fechar saudação" onClick={() => { stop.current(); cancelSpeech(); setKind(null); }}><X className="h-4 w-4" />Fechar</Button>
      </div>
    </div>
  );
}
