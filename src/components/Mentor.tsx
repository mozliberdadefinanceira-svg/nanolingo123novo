import { useEffect, useState, useSyncExternalStore } from "react";
import { BookOpen, NotebookPen, Search, Volume2, Snail, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { MASCOT_ASSETS, bookWords, mentorLine, mentorVoiceOn, type MentorLine } from "@/lib/mentor";
import { ptOf } from "@/lib/content";
import { useProgress, update } from "@/lib/progress";
import { speak, speakSequence, speechLang, speechRevision, subscribeSpeech, isSpeechActive } from "@/lib/speech";
import { ArticulatedMascot } from "@/components/ArticulatedMascot";
import { pronunciationGuide } from "@/lib/pronunciation";
import { explanations } from "@/lib/explain";
import { cn } from "@/lib/utils";
import { AudioInstruction } from "@/components/AudioInstruction";
import { Link } from "@tanstack/react-router";
import { RewardCollection } from "@/components/RewardCollection";
import { reactionLine, type MentorEmotion } from "@/lib/mentor-reactions";

type Crop = keyof typeof MASCOT_ASSETS;

export function Mascot({ crop = "full", celebrating = false, listening = false, className }: { crop?: Crop; celebrating?: boolean; listening?: boolean; className?: string }) {
  const speaking = useSyncExternalStore(subscribeSpeech, isSpeechActive, () => false);
  if (crop === "full") return <ArticulatedMascot speaking={speaking} listening={listening} celebrating={celebrating} className={className} />;
  return <img src={MASCOT_ASSETS[crop]} alt="NanoLingo, o teu mentor, com o livro B2" draggable={false}
    className={cn("object-contain", celebrating ? "mentor-celebrate" : "mentor-breathe", className)} />;
}

/** All mascot surfaces open the same local notebook without interrupting the lesson. */
export function Mentor({ welcome = false, message, celebrating = false, crop = "avatar", say, emotion = "ready", reactionSeed = 0, interactive = false, listening = false }: { welcome?: boolean; message?: string; celebrating?: boolean; crop?: Crop; say?: string; emotion?: MentorEmotion; reactionSeed?: number; interactive?: boolean; listening?: boolean }) {
  const p = useProgress();
  const [seed, setSeed] = useState(0);
  useEffect(() => { setSeed(Math.floor(Date.now() / 1000)); }, []);
  const hello: MentorLine = mentorLine("welcome", seed);
  const book = mentorLine("book", seed);
  const voice = mentorVoiceOn(p);
  const lang = speechLang("pt", p.locale);
  const spokenLine = welcome ? hello.pt : say;
  useEffect(() => {
    if (!spokenLine || !voice) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stop: (() => void) | undefined;
    const begin = () => {
      window.removeEventListener("pointerdown", begin);
      const revision = speechRevision();
      timer = setTimeout(() => {
        if (speechRevision() === revision) stop = speakSequence([{ text: spokenLine, lang }]);
      }, 400);
    };
    if (navigator.userActivation?.hasBeenActive) begin();
    else window.addEventListener("pointerdown", begin, { once: true });
    return () => { clearTimeout(timer); window.removeEventListener("pointerdown", begin); stop?.(); };
  }, [spokenLine, voice, lang]);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"words" | "notes" | "rules" | "rewards">("words");
  const [query, setQuery] = useState("");
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  const words = bookWords(p);
  const filtered = words.filter((w) => `${w.en} ${ptOf(w, p.locale)}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const rules = [...new Set(words.flatMap((w) => explanations(w.en)))];

  return <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (value) { setNote(p.mentorNote ?? ""); setSaved(false); if (voice) speak(book.pt, { lang }); } }}>
    <div data-mentor-emotion={emotion} className={cn("flex items-center", welcome ? "mb-6 gap-3 py-2" : "gap-2 py-1", crop === "full" && !welcome && "w-full flex-col gap-4 py-6 text-center", interactive && "nano-interaction")}>
      <DialogTrigger asChild>
        <Button variant="ghost" title="Abrir o livro B2" aria-label="Abrir o livro B2 do NanoLingo"
          className={cn("h-auto shrink-0 p-0 hover:bg-transparent", welcome ? "w-32 sm:w-40" : crop === "full" ? "w-48" : crop === "half" ? "w-28" : "w-16")}>
          <span className={cn("relative block", crop !== "full" && `mentor-reaction-${emotion}`)}><Mascot crop={welcome ? "half" : crop} listening={listening} celebrating={celebrating || emotion === "first" || emotion === "combo" || emotion === "success"} className={cn("w-full", crop === "full" && !welcome && "h-60")} />{emotion !== "ready" && <span className="mentor-affection absolute right-0 top-0 text-xl" aria-hidden="true">{emotion === "support" ? "💚" : emotion === "combo" ? "🔥" : emotion === "first" ? "🙌" : "✨"}</span>}</span>
        </Button>
      </DialogTrigger>
      <div className={cn("min-w-0 flex-1", crop === "full" && !welcome && "max-w-xs")}>
        {welcome ? <>
          <div className="mentor-bubble border border-primary/20 bg-secondary px-4 py-3">
            <p className="font-display text-xl font-bold">{hello.pt}</p>
            <p className="mt-1 text-sm text-muted-foreground">A tua voz tem lugar aqui. Um passo de cada vez!</p>
            <Button variant="ghost" size="sm" onClick={() => speak(hello.pt, { lang })} aria-label="Ouvir boas-vindas em português" className="mt-2 px-0 text-primary">
              <Volume2 /> Ouvir boas-vindas
            </Button>
          </div>
          <DialogTrigger asChild><Button variant="link" size="sm" className="mt-1 px-0"><BookOpen /> Meu livro B2</Button></DialogTrigger>
        </> : <>
          {(message || emotion !== "ready") && <p aria-live="polite" className={cn("text-sm font-semibold", emotion === "support" ? "text-primary" : "text-muted-foreground")}>{message ?? reactionLine(emotion, reactionSeed)}</p>}
          <DialogTrigger asChild><Button variant="link" size="sm" className="px-0"><BookOpen /> Livro B2</Button></DialogTrigger>
        </>}
      </div>
    </div>
    <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg p-5 sm:max-w-lg">
      <div className="flex items-center gap-3 pr-6">
        <Mascot crop="avatar" className="w-16 shrink-0" />
        <div><DialogTitle className="font-display text-2xl">Meu livro B2</DialogTitle><DialogDescription>{book.pt}</DialogDescription></div>
      </div>
      <AudioInstruction firstVisitKey={`notebook:${tab}`} text={tab === "words" ? "Este é o teu livro. Procura uma expressão ou toca no altifalante para ouvir inglês. O caracol lê devagar. Toca em Notas para escrever as tuas descobertas." : tab === "notes" ? "Escreve a tua descoberta no caderno e toca em Guardar notas." : tab === "rewards" ? "Estes são os teus tesouros dos jogos. Os títulos são conquistas tuas. Toca no altifalante para ouvir uma expressão em inglês." : "Lê as explicações destas expressões. Podes voltar às palavras ou às tuas notas nos botões acima."} />
      <div role="tablist" aria-label="Secções do livro" className="grid grid-cols-2 gap-1 border-b border-border pb-2 sm:grid-cols-4">
        {([['words', 'Palavras'], ['notes', 'Notas'], ['rules', 'Regras'], ['rewards', 'Tesouros']] as const).map(([id, label]) =>
          <Button key={id} role="tab" aria-selected={tab === id} aria-controls={`book-${id}`} id={`tab-${id}`} variant={tab === id ? "secondary" : "ghost"} onClick={() => setTab(id)}>{label}</Button>)}
      </div>
      <div role="tabpanel" id={`book-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "words" && <>
          <label className="mb-4 flex items-center gap-2 rounded-md border border-input bg-card px-3 py-2"><Search className="h-4 w-4 shrink-0 text-muted-foreground" /><input aria-label="Procurar no livro" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Procurar uma expressão…" className="w-full min-w-0 bg-transparent outline-hidden" /></label>
          <div className="divide-y divide-border">
            {filtered.map((w) => <div key={w.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-3">
              <div className="min-w-0"><p className="break-words font-bold">{w.en}</p><p className="text-sm text-muted-foreground">{ptOf(w, p.locale)}</p><p className="text-xs text-primary">{pronunciationGuide(w.en)}</p></div>
              <div className="flex shrink-0 gap-1"><Button variant="ghost" size="icon" title={`Ouvir ${w.en}`} aria-label={`Ouvir ${w.en}`} onClick={() => speak(w.en)}><Volume2 /></Button><Button variant="ghost" size="icon" title={`Ouvir ${w.en} devagar`} aria-label={`Ouvir ${w.en} devagar`} onClick={() => speak(w.en, { slow: true })}><Snail /></Button></div>
            </div>)}
          </div>
          {!filtered.length && <p className="py-5 text-center text-sm text-muted-foreground">Nenhuma expressão encontrada.</p>}
        </>}
        {tab === "notes" && <div className="space-y-3">
          <label htmlFor="mentor-note" className="block text-sm font-semibold">As minhas descobertas</label>
          <textarea id="mentor-note" value={note} onChange={(e) => { setNote(e.target.value); setSaved(false); }} rows={8} placeholder="Uma palavra nova, uma frase que quero lembrar…" className="w-full resize-y rounded-md border border-input bg-card p-3 outline-hidden focus:ring-2 focus:ring-ring" />
          <Button onClick={() => { update((current) => ({ ...current, mentorNote: note })); setSaved(true); }}><NotebookPen /> Guardar notas</Button>
          {saved && <p role="status" className="flex items-center gap-1 text-sm text-success"><Check className="h-4 w-4" /> Notas guardadas neste dispositivo.</p>}
        </div>}
        {tab === "rules" && <div className="space-y-4">{rules.map((rule) => <p key={rule} className="border-l-2 border-primary pl-3 text-sm leading-relaxed">{rule}</p>)}{!rules.length && <p className="text-sm text-muted-foreground">Cada expressão praticada traz novas descobertas. Continua — estou contigo!</p>}</div>}
        {tab === "rewards" && <RewardCollection />}
      </div>
      <Link to="/voz" className="border-t border-border pt-3 text-sm font-bold text-primary" onClick={() => setOpen(false)}>🎙️ Cápsula da Minha Voz · antes e depois</Link>
    </DialogContent>
  </Dialog>;
}