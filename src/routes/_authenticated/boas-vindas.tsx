import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Mentor } from "@/components/Mentor";
import { update } from "@/lib/progress";

export const Route = createFileRoute("/_authenticated/boas-vindas")({
  head: () => ({ meta: [
    { title: "Boas-vindas — NanoLingo" },
    { name: "description", content: "O NanoLingo conhece-te: o teu motivo, a tua meta diária e o teu nível de inglês." },
    { property: "og:title", content: "Boas-vindas — NanoLingo" },
    { property: "og:description", content: "Começa a tua trilha de inglês com o NanoLingo." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Welcome,
});

type Opt = { id: string; emoji: string; label: string; hint: string; reply: string };
const STEPS: { key: "reason" | "dailyMinutes" | "level"; ask: string; options: Opt[] }[] = [
  { key: "reason", ask: "Porque queres aprender inglês?", options: [
    { id: "trabalho", emoji: "💼", label: "Trabalho", hint: "Entrevistas e reuniões", reply: "Boa escolha! O inglês abre portas no trabalho." },
    { id: "viagem", emoji: "✈️", label: "Viajar", hint: "Aeroporto, hotel e rua", reply: "Que aventura! Vamos preparar-te para viajar." },
    { id: "filmes", emoji: "🎬", label: "Filmes e música", hint: "Entender sem legendas", reply: "Adoro! Um dia vais ver filmes sem legendas." },
    { id: "estudos", emoji: "🎓", label: "Estudos", hint: "Escola e bolsas", reply: "Excelente! Vamos reforçar os teus estudos." },
  ] },
  { key: "dailyMinutes", ask: "Quanto tempo queres praticar por dia?", options: [
    { id: "5", emoji: "🌱", label: "5 minutos", hint: "Leve", reply: "Cinco minutos todos os dias já fazem diferença!" },
    { id: "10", emoji: "🔥", label: "10 minutos", hint: "Regular", reply: "Dez minutos por dia, ritmo perfeito!" },
    { id: "15", emoji: "⚡", label: "15 minutos", hint: "Sério", reply: "Uau, quinze minutos! Vais avançar rápido." },
    { id: "20", emoji: "🚀", label: "20 minutos", hint: "Intenso", reply: "Vinte minutos! Que energia, estou contigo." },
  ] },
  { key: "level", ask: "Quanto inglês já sabes?", options: [
    { id: "zero", emoji: "🥚", label: "Nada ainda", hint: "Começo do zero", reply: "Perfeito, começamos juntos da primeira palavra." },
    { id: "pouco", emoji: "🐣", label: "Algumas palavras", hint: "Hello, thank you…", reply: "Ótimo, já tens uma base para crescer." },
    { id: "basico", emoji: "🐥", label: "Frases simples", hint: "Apresento-me", reply: "Muito bem! Vamos ganhar confiança a falar." },
    { id: "conversa", emoji: "🦅", label: "Converso um pouco", hint: "Quero fluência", reply: "Fantástico! Vamos levar-te à fluência." },
  ] },
];

function Welcome() {
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [seed, setSeed] = useState(0);
  const s = STEPS[step]!;
  const chosen = s.options.find((o) => o.id === answers[s.key]);
  const intro = step === 0 ? "Olá! Eu sou o NanoLingo. Vou conhecer-te em três passos. " : "";
  const message = chosen ? chosen.reply : intro + s.ask;

  function pick(o: Opt) { setAnswers({ ...answers, [s.key]: o.id }); setSeed(seed + 1); }
  async function next() {
    if (step < STEPS.length - 1) { setStep(step + 1); return; }
    update((q) => ({ ...q, profile: { reason: answers["reason"] ?? "", dailyMinutes: Number(answers["dailyMinutes"] ?? 10), level: answers["level"] ?? "zero" } }));
    await nav({ to: "/", replace: true });
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-background px-5 py-6">
      <div className="mb-4 flex gap-2" aria-label={`Passo ${step + 1} de ${STEPS.length}`}>
        {STEPS.map((_, i) => <span key={i} className={`h-2 flex-1 rounded-full transition-colors ${i <= step ? "bg-primary" : "bg-muted"}`} />)}
      </div>
      <Mentor key={`${step}-${chosen?.id ?? "ask"}`} crop="full" message={message} say={message} emotion={chosen ? "success" : "ready"} reactionSeed={seed} celebrating={!!chosen && step === STEPS.length - 1} />
      <h1 className="mb-4 mt-4 font-display text-2xl font-bold">{s.ask}</h1>
      <div className="grid grid-cols-2 gap-3">
        {s.options.map((o) => {
          const on = answers[s.key] === o.id;
          return (
            <button key={o.id} type="button" aria-pressed={on} onClick={() => pick(o)}
              className={`flex flex-col items-start gap-1 rounded-3xl border-2 p-4 text-left transition-transform active:scale-95 ${on ? "scale-[1.03] border-primary bg-primary/10 shadow-[var(--shadow-pop)]" : "border-border bg-card"}`}>
              <span className={`text-4xl ${on ? "animate-flame-pop" : ""}`} aria-hidden="true">{o.emoji}</span>
              <span className="font-bold">{o.label}</span>
              <span className="text-xs text-muted-foreground">{o.hint}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-auto flex gap-3 pt-6">
        {step > 0 && <button type="button" onClick={() => setStep(step - 1)} className="rounded-2xl border-2 border-border px-5 py-4 font-bold">Voltar</button>}
        <button type="button" disabled={!chosen} onClick={() => void next()} className="flex-1 rounded-2xl bg-primary py-4 font-bold text-primary-foreground disabled:opacity-40">
          {step < STEPS.length - 1 ? "Continuar" : "Começar a aprender 🚀"}
        </button>
      </div>
    </div>
  );
}
