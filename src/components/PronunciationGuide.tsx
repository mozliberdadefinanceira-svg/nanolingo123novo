import { useEffect, useRef, useState } from "react";
import { Snail, Turtle, Volume2 } from "lucide-react";
import { pronunciationTokens } from "@/lib/pronunciation";
import { speakGuided, type PlaybackMode } from "@/lib/speech";

export function PronunciationGuide({ text, compact = false }: { text: string; compact?: boolean }) {
  const tokens = pronunciationTokens(text);
  const [playing, setPlaying] = useState<PlaybackMode | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const stopRef = useRef<() => void>(() => {});

  useEffect(() => () => stopRef.current(), []);

  function play(mode: PlaybackMode, only?: number) {
    stopRef.current();
    setPlaying(only === undefined ? mode : null);
    setActive(only ?? 0);
    const offset = only ?? 0;
    stopRef.current = speakGuided(only === undefined ? text : tokens[only]!.text, {
      mode,
      onWord: (i) => setActive(i === null ? null : i + offset),
      onEnd: () => { setPlaying(null); setActive(null); },
    });
  }

  return (
    <section className={compact ? "w-full rounded-xl border border-primary/20 bg-card p-2 text-left" : "w-full rounded-3xl border-2 border-primary/20 bg-card p-4 text-left"} aria-label="Guia de pronúncia em português">
      <div className={compact ? "mb-1 flex items-center justify-between gap-2" : "mb-3 flex items-center justify-between gap-2"}>
        <p className={compact ? "text-[10px] font-extrabold uppercase tracking-wide text-primary" : "text-xs font-extrabold uppercase tracking-widest text-primary"}>Como ler · guia aproximado</p>
        <span className={compact ? "text-[10px] font-semibold text-muted-foreground" : "text-xs font-semibold text-muted-foreground"}>🇺🇸 Áudio americano</span>
      </div>
      <div className={compact ? "flex flex-wrap justify-center gap-1" : "flex flex-wrap justify-center gap-2"} aria-live="polite">
        {tokens.map((token, index) => (
          <button
            type="button"
            onClick={() => play("ultraSlow", index)}
            aria-label={`Ouvir "${token.text}" em câmera lenta`}
            key={`${token.text}-${index}`}
            className={compact
              ? `rounded-lg border px-2 py-1 text-center transition-all duration-150 ${active === index ? "scale-105 border-accent bg-accent text-accent-foreground shadow-[var(--shadow-pop)]" : "border-border bg-background"}`
              : `rounded-2xl border-2 px-3 py-2 text-center transition-all duration-150 ${active === index ? "scale-105 border-accent bg-accent text-accent-foreground shadow-[var(--shadow-pop)]" : "border-border bg-background"}`}
            data-active={active === index ? "true" : "false"}
          >
            <span className={compact ? "block font-display text-sm font-bold leading-none" : "block font-display text-xl font-bold leading-none"}>{token.text}</span>
            <span className={compact ? "mt-0.5 block text-[11px] font-bold" : "mt-1 block text-sm font-bold"}>{token.guide}</span>
          </button>
        ))}
      </div>
      <div className={compact ? "mt-1.5 grid grid-cols-3 gap-1" : "mt-4 grid grid-cols-3 gap-2"}>
        <button
          type="button"
          onClick={() => play("normal")}
          aria-pressed={playing === "normal"}
          className={compact
            ? `flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] font-bold transition ${playing === "normal" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`
            : `flex items-center justify-center gap-2 rounded-2xl px-3 py-3 text-sm font-bold transition ${playing === "normal" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
        >
          <Volume2 className={compact ? "h-3.5 w-3.5 shrink-0" : "h-5 w-5 shrink-0"} />{compact ? "Normal" : "Ritmo normal"}
        </button>
        <button
          type="button"
          onClick={() => play("paused")}
          aria-pressed={playing === "paused"}
          className={compact
            ? `flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] font-bold transition ${playing === "paused" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`
            : `flex items-center justify-center gap-2 rounded-2xl px-3 py-3 text-sm font-bold transition ${playing === "paused" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
        >
          <Snail className={compact ? "h-3.5 w-3.5 shrink-0" : "h-5 w-5 shrink-0"} />{compact ? "Pausado" : "Palavra por palavra"}
        </button>
        <button
          type="button"
          onClick={() => play("ultraSlow")}
          aria-pressed={playing === "ultraSlow"}
          className={compact
            ? `flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] font-bold transition ${playing === "ultraSlow" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`
            : `flex items-center justify-center gap-2 rounded-2xl px-3 py-3 text-sm font-bold transition ${playing === "ultraSlow" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}
        >
          <Turtle className={compact ? "h-3.5 w-3.5 shrink-0" : "h-5 w-5 shrink-0"} />{compact ? "Lento" : "Muito lento"}
        </button>
      </div>
      {!compact && <p className="mt-2 text-center text-xs font-semibold text-muted-foreground">Toque numa palavra para ouvir só ela, bem devagar.</p>}
    </section>
  );
}
