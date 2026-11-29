import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Keyboard, Lightbulb, Mic, Volume2, X } from "lucide-react";
import { PhoneticDiagnosis } from "@/components/PhoneticDiagnosis";
import { WhyBox } from "@/components/WhyBox";
import { Shell } from "@/components/Shell";
import { scenarioById, judgeTurn, dialogXp, type Reply } from "@/lib/dialogs";
import { finishDialog, useProgress } from "@/lib/progress";
import { recognitionSupported, speak, speakSequence, speechLang, tone, sfx } from "@/lib/speech";
import { useVoiceCapture } from "@/hooks/use-voice-capture";
import { VoiceLive } from "@/components/VoiceLive";
import { VoiceMirror } from "@/components/VoiceMirror";
import { OfflinePractice, type PracticeTarget } from "@/components/OfflinePractice";
import { Celebrate } from "@/components/Celebrate";
import { almost } from "@/lib/warmth";
import { pronunciationGuide } from "@/lib/pronunciation";
import { Mentor } from "@/components/Mentor";
import { VoiceCapsule } from "@/components/VoiceCapsule";
import { AudioInstruction } from "@/components/AudioInstruction";
import { guidanceVoiceOn } from "@/lib/guidance";

export const Route = createFileRoute("/_authenticated/dialogo/$id")({
  loader: ({ params }) => { const s = scenarioById(params.id); if (!s) throw notFound(); return { title: s.title }; },
  head: ({ loaderData }) => ({ meta: [
    { title: `${loaderData?.title ?? "Diálogo"} — Modo Diálogo NanoLingo` },
    { name: "description", content: "Conversa guiada por voz em inglês americano." },
    { property: "og:title", content: `${loaderData?.title ?? "Diálogo"} — NanoLingo` },
    { property: "og:description", content: "Ouve, responde ao microfone e ganha XP." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Dialog,
});

type Line = { who: "them" | "me"; en: string; pt?: string };
type Feedback = { kind: "ok" | "close" | "wrong"; heard: string; reply?: Reply } | null;

function Dialog() {
  const p = useProgress();
  const { id } = Route.useParams();
  const s = scenarioById(id)!;
  const [i, setI] = useState(0);
  const [log, setLog] = useState<Line[]>([]);
  const [results, setResults] = useState<{ helped: boolean }[]>([]);
  const [help, setHelp] = useState(false);
  const [fb, setFb] = useState<Feedback>(null);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const voice = useVoiceCapture();
  const [mic, setMic] = useState(false);
  const [xp, setXp] = useState<number | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const turn = s.turns[i];

  useEffect(() => { setMic(recognitionSupported()); }, []);
  useEffect(() => {
    if (!turn) return undefined;
    setLog((l) => [...l, { who: "them", en: turn.partner, pt: turn.partnerPt }]);
    if (guidanceVoiceOn(p)) {
      const stop = speakSequence([{ text: "Ouve a outra pessoa em inglês.", lang: speechLang("pt", p.locale) }, { text: turn.partner, lang: "en-US" }, { text: "Agora responde em inglês. Toca no microfone ou em Teclado. Se precisares, toca em Sugestões.", lang: speechLang("pt", p.locale) }]);
      return stop;
    }
    speak(turn.partner);
    return undefined;
  }, [i]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [log, fb, help]);

  function accept(reply: Reply, heard: string) {
    tone(true);
    setLog((l) => [...l, { who: "me", en: heard || reply.en, pt: reply.pt }]);
    const next = [...results, { helped: help }];
    setResults(next); setFb(null); setHelp(false); setText("");
    if (i + 1 >= s.turns.length) { const gained = dialogXp(next); finishDialog(s.id, gained); sfx("win"); setXp(gained); }
    else setTimeout(() => setI(i + 1), 500);
  }
  function check(heard: string[]) {
    if (!turn) return;
    const r = judgeTurn(heard, turn);
    const said = heard[0] ?? "";
    if ((r.kind === "exact" || r.kind === "close") && r.reply) return accept(r.reply, said);
    tone(false);
    setFb({ kind: r.kind === "close" ? "close" : "wrong", heard: said, ...(r.reply ? { reply: r.reply } : {}) });
    if (r.kind === "wrong") setHelp(true);
  }
  async function talk() {
    if (voice.on) return voice.stop();
    setListening(true);
    const heard = await voice.capture("en-US");
    setListening(false);
    if (heard.length) check(heard);
  }

  const practice: PracticeTarget | undefined = turn ? { text: turn.replies[0]!.en, lang: "en-US", onDone: (ok) => { if (ok) accept(turn.replies[0]!, turn.replies[0]!.en); } } : undefined;

  if (xp !== null) return (
    <Shell nav={false}>
      <Celebrate emoji={s.emoji} title="Conversa concluída!" seed={xp}
        stats={[{ label: "sem ajuda", value: `${results.filter((r) => !r.helped).length}/${results.length}` }, { label: "XP", value: `+${xp}` }, { label: "falas", value: String(results.length) }]}>
        <Link to="/dialogos" className="w-full max-w-sm rounded-2xl bg-primary py-4 font-bold text-primary-foreground">Outro diálogo</Link>
        <Link to="/" className="font-semibold text-muted-foreground">Voltar ao início</Link>
      </Celebrate>
    </Shell>
  );

  return (
    <Shell nav={false}>
      <div className="mb-4 flex items-center gap-3" data-guided-practice="true">
        <Link to="/dialogos" aria-label="Sair"><X /></Link>
        <h1 className="flex-1 font-display text-lg font-bold">{s.emoji} {s.title}</h1>
        <span className="text-sm font-semibold text-muted-foreground">{i + 1}/{s.turns.length}</span>
      </div>
      <Mentor key={i} emotion={fb ? "support" : i > 0 ? "success" : "ready"} message={fb ? "Sem pressa. Uma conversa aprende-se conversando." : "Estou contigo nesta conversa. A tua voz conta!"} />
      <AudioInstruction auto={false} text={help ? "Escolhe uma sugestão para ouvir devagar. Depois responde em inglês no microfone ou no teclado." : "Ouve a outra pessoa. Agora responde em inglês. Toca em Sugestões se precisares de uma frase para começar."} />
      <div className="flex flex-1 flex-col gap-3 pb-4">
        {log.map((l, k) => (
          <div key={k} className={`max-w-[85%] rounded-3xl p-4 ${l.who === "them" ? "self-start bg-card border border-border" : "self-end bg-primary text-primary-foreground"}`}>
            <div className="flex items-start gap-2">
              <p className="flex-1 font-display text-lg font-bold">{l.en}</p>
              {l.who === "them" && <button aria-label="Ouvir" onClick={() => speak(l.en)}><Volume2 className="h-5 w-5 text-primary" /></button>}
            </div>
            {l.pt && <p className={`text-sm ${l.who === "them" ? "text-muted-foreground" : "opacity-80"}`}>{l.pt}</p>}
          </div>
        ))}
        {!listening && !voice.on && log.filter((line) => line.who === "me").at(-1) && <details className="py-3"><summary className="cursor-pointer font-semibold text-primary">🎙️ Guardar a minha voz</summary><VoiceCapsule key={i} text={log.filter((line) => line.who === "me").at(-1)?.en ?? "Hello"} /></details>}
        {fb && (
          <div role="status" className={`rounded-2xl p-3 text-sm ${fb.kind === "close" ? "bg-warning/15" : "bg-destructive/10"}`}>
            {fb.heard && <p>Ouvi: <b>“{fb.heard}”</b></p>}
            {fb.kind === "close" && fb.reply ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span>Quiseste dizer <b>{fb.reply.en}</b>?</span>
                <button className="rounded-xl bg-primary px-3 py-1 font-bold text-primary-foreground" onClick={() => accept(fb.reply!, fb.reply!.en)}>Sim</button>
                <button className="rounded-xl bg-card px-3 py-1 font-bold" onClick={() => setFb(null)}>Não, repetir</button>
              </div>
            ) : <p>{almost(i)} Experimenta uma das sugestões abaixo.</p>}
            {fb.heard && turn && <VoiceMirror text={(fb.reply ?? turn.replies[0]!).en} />}
            {fb.heard && turn && <PhoneticDiagnosis target={(fb.reply ?? turn.replies[0]!).en} heard={fb.heard} />}
            {turn && <WhyBox en={(fb.reply ?? turn.replies[0]!).en} heard={fb.heard} />}
          </div>
        )}
        {help && turn && (
          <div className="rounded-3xl border-2 border-primary/30 bg-card p-3">
            <p className="mb-2 text-sm font-bold text-primary">💡 Podes responder assim:</p>
            {turn.replies.map((r) => (
              <button key={r.en} onClick={() => speak(r.en, { slow: true })} className="mb-2 block w-full rounded-2xl bg-muted p-3 text-left">
                <b className="block">{r.en}</b>
                <span className="block text-xs text-muted-foreground">{pronunciationGuide(r.en)}</span>
                <span className="block text-sm">{r.pt}</span>
              </button>
            ))}
          </div>
        )}
        <div ref={bottom} />
      </div>
      <div className="sticky bottom-0 bg-background pb-4 pt-2">
        <p className="mb-2 text-center text-sm font-bold text-primary">🇺🇸 Responde em inglês</p>
        {!typing && !mic && practice ? (
          <OfflinePractice key={i} {...practice} />
        ) : typing || !mic ? (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) check([text]); }}>
            <input aria-label="Resposta" value={text} onChange={(e) => setText(e.target.value)} className="flex-1 rounded-2xl border border-border bg-card px-4 py-3" placeholder="Escreve em inglês…" />
            <button className="rounded-2xl bg-primary px-5 font-bold text-primary-foreground">OK</button>
          </form>
        ) : (
          <div className="flex flex-col items-center gap-2"><button onClick={talk} className={`mx-auto grid h-20 w-20 place-items-center rounded-full bg-primary text-primary-foreground ${listening ? "animate-pulse" : ""}`} aria-label="Falar"><Mic className="h-9 w-9" /></button>
          <VoiceLive on={voice.on} ready={voice.ready} speaking={voice.speaking} interim={voice.interim} message={voice.message} error={voice.error} practice={practice} onKeyboard={() => { voice.clear(); setTyping(true); }} /></div>
        )}
        <div className="mt-3 flex justify-center gap-4 text-sm font-semibold text-muted-foreground">
          {!help && <button onClick={() => setHelp(true)} className="flex items-center gap-1"><Lightbulb className="h-4 w-4" /> Sugestões</button>}
          {<button onClick={() => setTyping(!typing)} className="flex items-center gap-1"><Keyboard className="h-4 w-4" /> {typing ? (mic ? "Usar voz" : "Praticar voz") : "Teclado"}</button>}
        </div>
      </div>
    </Shell>
  );
}
