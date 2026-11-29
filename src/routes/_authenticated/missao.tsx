import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Volume2, Snail } from "lucide-react";
import { Shell } from "@/components/Shell";
import { MicButton } from "@/components/Session";
import { VoiceMirror } from "@/components/VoiceMirror";
import { Celebrate } from "@/components/Celebrate";
import { isMatch, speak, speakSequence, speechLang, sfx } from "@/lib/speech";
import { pronunciationGuide } from "@/lib/pronunciation";
import { finishOnboarding, update, useProgress } from "@/lib/progress";
import { almost } from "@/lib/warmth";
import { AudioInstruction } from "@/components/AudioInstruction";
import { guidanceVoiceOn } from "@/lib/guidance";

export const Route = createFileRoute("/_authenticated/missao")({
  head: () => ({ meta: [
    { title: "Primeira missão — NanoLingo" },
    { name: "description", content: "Em 90 segundos, pede um café em inglês com a tua voz e conquista a primeira vitória." },
    { property: "og:title", content: "Primeira missão — NanoLingo" },
    { property: "og:description", content: "A tua primeira frase real em inglês, em 90 segundos." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Mission,
});

const PHRASE = "A coffee, please!";
export const MISSION_XP = 20;

function Mission() {
  const p = useProgress();
  const instruction = "Significa: um café, por favor. Agora toca no microfone e repete em inglês. Se não puderes usar o microfone, toca em Usar teclado.";
  const teach = () => {
    if (guidanceVoiceOn(p)) speakSequence([{ text: "Ouve como pedir um café em inglês.", lang: speechLang("pt", p.locale) }, { text: PHRASE, lang: "en-US" }, { text: instruction, lang: speechLang("pt", p.locale) }]);
    else speak(PHRASE);
  };
  const [stage, setStage] = useState<"intro" | "speak" | "win">("intro");
  const [tries, setTries] = useState(0);
  const [heard, setHeard] = useState<string | null>(null);

  function onResult(alts: string[]) {
    setHeard(alts[0] ?? "");
    // A brave third try always counts: the first minute must end in a win.
    if (isMatch(alts, [PHRASE, "coffee please"], { teaching: true }) || tries >= 2) {
      sfx("win"); finishOnboarding(MISSION_XP); setStage("win");
    } else { sfx("close"); setTries(tries + 1); }
  }

  if (stage === "win") return (
    <Shell nav={false}>
      <Celebrate emoji="☕" title="Pediste o teu primeiro café em inglês!" seed={1}
        stats={[{ label: "frase real", value: "1" }, { label: "XP", value: `+${MISSION_XP}` }, { label: "segundos", value: "<90" }]}>
        <p className="text-muted-foreground">Num café em Nova Iorque, isto funcionava mesmo. Tu consegues — e isto é só o começo.</p>
        <VoiceMirror text={PHRASE} />
        <Link to="/" className="w-full max-w-sm rounded-2xl bg-primary py-4 font-bold text-primary-foreground">Começar a minha trilha</Link>
      </Celebrate>
    </Shell>
  );

  return (
    <Shell nav={false}>
      <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center" data-guided-practice={stage === "speak" ? "true" : undefined}>
        {stage === "intro" ? (
          <>
            <div className="text-7xl">☕🇺🇸</div>
            <h1 className="font-display text-3xl font-bold">Bem-vindo! A tua primeira missão</h1>
            <p className="text-muted-foreground">Estás num café em Nova Iorque. Em menos de 90 segundos vais pedir um café em inglês — com a tua voz. Sem vergonha: aqui errar é treinar.</p>
            <button onClick={() => { setStage("speak"); teach(); }} className="w-full max-w-sm rounded-2xl bg-primary py-4 font-bold text-primary-foreground">Aceito a missão! 🚀</button>
            <button onClick={() => update((p) => ({ ...p, onboarded: true }))} className="text-sm text-muted-foreground underline"><Link to="/">Saltar por agora</Link></button>
          </>
        ) : (
          <>
            <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">O empregado sorri: “Hi! What can I get you?”</p>
            <div className="w-full rounded-3xl border-2 border-primary/25 bg-card p-5 shadow-[var(--shadow-pop)]">
              <h2 className="font-display text-4xl font-bold text-primary">{PHRASE}</h2>
              <p className="mt-1 text-muted-foreground">Um café, por favor!</p>
              <p className="mt-2 text-sm font-semibold">🗣️ {pronunciationGuide(PHRASE)}</p>
              <div className="mt-3 flex justify-center gap-2">
                <button onClick={() => speak(PHRASE)} className="flex items-center gap-1 rounded-xl bg-secondary px-3 py-2 text-sm font-bold"><Volume2 className="h-4 w-4" />Ouvir</button>
                <button onClick={() => speak(PHRASE, { slow: true })} className="flex items-center gap-1 rounded-xl bg-secondary px-3 py-2 text-sm font-bold"><Snail className="h-4 w-4" />Lento</button>
              </div>
            </div>
            {heard !== null && <p role="status" className="rounded-2xl bg-accent/15 p-3 text-sm">Ouvi “{heard}”. {almost(tries)} Mais uma vez, com confiança!</p>}
            <AudioInstruction text={instruction} auto={false} onPlay={teach} />
            <MicButton key={tries} lang="en-US" onResult={onResult} practice={{ text: PHRASE, lang: "en-US", onDone: (ok) => { if (ok) onResult([PHRASE]); } }} />
          </>
        )}
      </div>
    </Shell>
  );
}
