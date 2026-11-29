import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { Shell } from "@/components/Shell";
import { MicButton } from "@/components/Session";
import { ALL_WORDS, builderSentences, levelWords, helpOptions, ptOf, ptAnswers, shuffle } from "@/lib/content";
import { isMatch, speak, speechLang, tone, sfx } from "@/lib/speech";
import { cheer, comboMilestone } from "@/lib/warmth";
import { recordAnswer, useProgress, update } from "@/lib/progress";
import { FEVER_CARD_SECONDS, FEVER_ROUND_SECONDS, REVENGE_POINTS, feverCardSeconds, feverMultiplier, feverPoints, isFever } from "@/lib/fever";
import { MATCH_PAIRS, MATCH_ROUND_SECONDS, matchPoints, replaceMatchedPair } from "@/lib/match";
import type { Word } from "@/lib/content";
import { getPersonalItems, selectPersonalItems } from "@/lib/personal";
import { Mentor } from "@/components/Mentor";
import { AudioInstruction } from "@/components/AudioInstruction";
import { Button } from "@/components/ui/button";
import { GAME_GUIDES, guideSeen } from "@/lib/guidance";
import { useGameRewards } from "@/components/RewardChest";
import { mentorEmotion } from "@/lib/mentor-reactions";

export const Route = createFileRoute("/_authenticated/jogos")({
  head: () => ({ meta: [
    { title: "Minijogos — NanoLingo" },
    { name: "description", content: "Quick Choice falado e Construtor de Frases para fixar o inglês." },
    { property: "og:title", content: "Minijogos — NanoLingo" },
    { property: "og:description", content: "Jogos rápidos de fixação por voz." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ]}),
  component: Games,
});

function Games() {
  type Game = "qc" | "sb" | "fr" | "mm" | "clock" | "sounds";
  const p = useProgress();
  const [g, setG] = useState<Game | null>(null);
  const [pending, setPending] = useState<Game | null>(null);
  const choose = (game: Game) => { if ((p.guidesSeen ?? []).includes(`game:${game}`)) setG(game); else setPending(game); };
  return (
    <Shell>
      <h1 className="mb-6 font-display text-3xl font-bold">Minijogos</h1>
      {!g && !pending && <Mentor message="Vamos brincar com o que já aprendeste? Estou na tua equipa!" />}
      {pending && <div data-guided-practice="true">
        <AudioInstruction text={GAME_GUIDES[pending] ?? "Ouve e segue as opções da partida."} />
        <div className="flex flex-wrap gap-2"><Button onClick={() => { update((q) => ({ ...q, guidesSeen: guideSeen(q.guidesSeen, `game:${pending}`) })); setG(pending); setPending(null); }}>Começar partida</Button><Button variant="ghost" onClick={() => setPending(null)}>Voltar</Button></div>
      </div>}
      {!g && !pending && (
        <div className="space-y-3">
          <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">😎 Modo casual · 60 segundos</p>
          <Card onClick={() => choose("clock")} emoji="⏰" title="Desafio do Relógio" text="Vês em português, tocas no inglês. Quantas fazes em 60s?" />
          <Card onClick={() => choose("sounds")} emoji="👂" title="Reconhecimento de Sons" text="Só ouves o som — descobre qual palavra foi dita!" />
          <p className="pt-2 text-sm font-bold uppercase tracking-wider text-muted-foreground">🔥 Desafios</p>
          <Card onClick={() => choose("fr")} emoji="🔥" title="Fever Rush" text="45 segundos, combos e multiplicadores até 5x!" />
          <Card onClick={() => choose("mm")} emoji="🧠" title="Match Madness" text="60 segundos a ligar pares inglês ↔ português!" />
          <Card onClick={() => choose("qc")} emoji="⚡" title="Quick Choice falado" text="Ouve em inglês e diz a opção certa." />
          <Card onClick={() => choose("sb")} emoji="🧩" title="Construtor de Frases" text="Monta a frase e diz em voz alta." />
        </div>
      )}
      {g && <span data-guided-practice="true" className="hidden" />}
      {(g === "clock" || g === "sounds") && <Casual60 key={g} mode={g} onExit={() => setG(null)} />}
      {g === "qc" && <QuickChoice onExit={() => setG(null)} />}
      {g === "fr" && <FeverRush onExit={() => setG(null)} />}
      {g === "mm" && <MatchMadness onExit={() => setG(null)} />}
      {g === "sb" && <Builder onExit={() => setG(null)} />}
    </Shell>
  );
}
function Card(p: { onClick: () => void; emoji: string; title: string; text: string }) {
  return (
    <button onClick={p.onClick} className="flex w-full items-center gap-4 rounded-3xl border-2 border-border bg-card p-5 text-left">
      <span className="text-4xl">{p.emoji}</span>
      <span><b className="block font-display text-lg">{p.title}</b><span className="text-sm text-muted-foreground">{p.text}</span></span>
    </button>
  );
}

function QuickChoice({ onExit }: { onExit: () => void }) {
  const { locale } = useProgress();
  const [round, setRound] = useState(0);
  const [pts, setPts] = useState(0);
  const [combo, setCombo] = useState(0);
  const [words] = useState(() => [
    ...easyFirst().slice(0, 6),
    ...selectPersonalItems(getPersonalItems(), 2),
  ]);
  const [fb, setFb] = useState<boolean | null>(null);
  const [missed, setMissed] = useState<Word[]>([]);
  const [revenge, setRevenge] = useState<"no" | "play" | "done">("no");
  const w = words[round];
  const [opts, setOpts] = useState<string[]>([]);
  const rewards = useGameRewards({ combo, score: pts, previousHigh: Number.MAX_SAFE_INTEGER, finished: false });
  useEffect(() => { if (w) { setOpts(helpOptions(w, locale)); setTimeout(() => speak(w.en), 200); } }, [round]);
  if (!w && revenge === "play") return <Revenge words={missed} onDone={(r) => { setPts(pts + r / 5); setRevenge("done"); }} />;
  if (!w) return <End pts={pts} total={words.length + (revenge === "done" ? missed.length : 0)} onExit={onExit} revenge={revenge === "no" ? missed.length : 0} onRevenge={() => setRevenge("play")} />;
  const go = (ok: boolean) => { if (fb !== null || rewards.paused) return; tone(ok); setCombo(ok ? combo + 1 : 0); setFb(ok); if (ok) setPts(pts + 1); else setMissed((m) => [...m, w]); setTimeout(() => { setFb(null); setRound(round + 1); }, 900); };
  return (
    <div className="flex flex-1 flex-col items-center gap-6">
      {rewards.chest}
      <Mentor emotion={mentorEmotion(fb, true, combo)} reactionSeed={round} />
      <p className="text-sm font-bold text-muted-foreground">{round + 1}/{words.length} · {pts} pts</p>
      <button onClick={() => speak(w.en)} className="grid h-24 w-24 place-items-center rounded-3xl bg-secondary"><Volume2 className="h-12 w-12 text-primary" /></button>
      <div className="grid w-full grid-cols-2 gap-2">
        {opts.map((o) => <div key={o} className={`rounded-2xl border-2 p-3 text-center font-semibold ${fb !== null && o === ptOf(w, locale) ? "border-success bg-success/10" : "border-border bg-card"}`}>{o}</div>)}
      </div>
      {fb === null && <MicButton key={round} lang={speechLang("pt", locale)} onResult={(a) => a.length && go(isMatch(a, ptAnswers(w)))} />}
      {fb !== null && <p className="font-display text-2xl font-bold">{fb ? "✅ Certo!" : "💡 Era esta!"}</p>}
    </div>
  );
}

function Builder({ onExit }: { onExit: () => void }) {
  const [list, setList] = useState(() => builderSentences());
  const [missed, setMissed] = useState<string[]>([]);
  const [revenge, setRevenge] = useState<"no" | "play" | "done">("no");
  const miss = (x: string) => setMissed((m) => (m.includes(x) ? m : [...m, x]));
  const [i, setI] = useState(0);
  const [pts, setPts] = useState(0);
  const s = list[i];
  const [pool, setPool] = useState<string[]>([]);
  const [built, setBuilt] = useState<string[]>([]);
  const [stage, setStage] = useState<"build" | "say">("build");
  const [combo, setCombo] = useState(0);
  const rewards = useGameRewards({ combo, score: pts, previousHigh: Number.MAX_SAFE_INTEGER, finished: false });
  useEffect(() => { if (s) { setPool(shuffle(s.split(" "))); setBuilt([]); setStage("build"); } }, [i, list.length]);
  if (!s) return <End pts={pts} total={list.length} onExit={onExit}
    revenge={revenge === "no" ? missed.length : 0}
    onRevenge={() => { setList([...list, ...missed]); setRevenge("play"); }} />;
  const check = () => {
    const ok = built.join(" ") === s; tone(ok);
    if (!ok) setCombo(0);
    if (ok) { setStage("say"); speak(s); } else { miss(s); setPool(shuffle(s.split(" "))); setBuilt([]); }
  };
  return (
    <div className="flex flex-1 flex-col gap-5">
      {rewards.chest}
      <Mentor emotion={stage === "say" ? "success" : "ready"} reactionSeed={i} />
      <p className="text-center text-sm font-bold text-muted-foreground">{revenge === "play" ? "⚔️ Revanche · " : ""}{i + 1}/{list.length}</p>
      <div className="min-h-20 rounded-2xl border-2 border-dashed border-border p-3 text-lg font-semibold">{built.join(" ")}</div>
      {stage === "build" ? (
        <>
          <div className="flex flex-wrap gap-2">
            {pool.map((t, j) => <button key={j} onClick={() => { setBuilt([...built, t]); setPool(pool.filter((_, x) => x !== j)); }} className="rounded-xl bg-secondary px-3 py-2 font-semibold">{t}</button>)}
          </div>
          <div className="flex gap-2">
            <button onClick={() => { setPool(shuffle(s.split(" "))); setBuilt([]); }} className="flex-1 rounded-2xl bg-muted py-3 font-bold">Limpar</button>
            <button disabled={pool.length > 0} onClick={check} className="flex-1 rounded-2xl bg-primary py-3 font-bold text-primary-foreground disabled:opacity-40">Verificar</button>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <p className="font-semibold text-success">Boa! Agora diz a frase em voz alta.</p>
          <MicButton key={i} lang="en-US" onResult={(a) => {
            const ok = isMatch(a, [s]); tone(ok);
            setCombo(ok ? combo + 1 : 0);
            if (ok) { setPts(pts + 1); update((q) => ({ ...q, xp: q.xp + 15 })); } else miss(s);
            setI(i + 1);
          }} />
        </div>
      )}
    </div>
  );
}

function End({ pts, total, onExit, revenge = 0, onRevenge }: { pts: number; total: number; onExit: () => void; revenge?: number; onRevenge?: () => void }) {
  const rewards = useGameRewards({ combo: 0, score: pts, previousHigh: Number.MAX_SAFE_INTEGER, finished: true, won: pts >= total / 2 });
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      {rewards.chest}
      <Mentor crop="full" celebrating message="Cada partida faz a tua confiança crescer!" />
      <h2 className="font-display text-3xl font-bold">{pts}/{total}</h2>
      {onRevenge && <RevengeButton count={revenge} onClick={onRevenge} />}
      <button onClick={onExit} className="w-full rounded-2xl bg-primary py-4 font-bold text-primary-foreground">Voltar aos jogos</button>
    </div>
  );
}

/** Easy words first (1st–2nd grade), then the rest, so the first wins come fast. */
function easyFirst(extra: Word[] = []): Word[] {
  const easy = shuffle([...levelWords(1), ...levelWords(2)]).slice(0, 8);
  return [...easy, ...shuffle([...ALL_WORDS.filter((w) => !easy.some((e) => e.id === w.id)), ...extra])];
}

/** Revenge round: replay missed words calmly to master them and win points back. */
function Revenge({ words, onDone }: { words: Word[]; onDone: (points: number) => void }) {
  const { locale } = useProgress();
  const [i, setI] = useState(0);
  const [pts, setPts] = useState(0);
  const [fb, setFb] = useState<boolean | null>(null);
  const w = words[i];
  const [opts, setOpts] = useState<string[]>([]);
  useEffect(() => { if (w) { setOpts(helpOptions(w, locale)); speak(w.en); } else onDone(pts); }, [i]);
  if (!w) return null;
  const go = (ok: boolean) => {
    if (fb !== null) return;
    tone(ok); setFb(ok); recordAnswer(w.id, ok);
    const next = ok ? pts + REVENGE_POINTS : pts;
    if (ok) setPts(next);
    setTimeout(() => { setFb(null); setI(i + 1); }, 900);
  };
  return (
    <div className="flex flex-1 flex-col items-center gap-5">
      <p className="text-sm font-extrabold uppercase tracking-widest text-accent">⚔️ Rodada de Revanche · {i + 1}/{words.length}</p>
      <p className="font-bold">+{pts} pts recuperados</p>
      <button onClick={() => speak(w.en)} className="w-full rounded-3xl border-2 border-border bg-card p-6 text-center">
        <span className="block font-display text-4xl font-bold">{w.en}</span>
        <span className="mt-1 flex items-center justify-center gap-1 text-sm text-muted-foreground"><Volume2 className="h-4 w-4" />toca para ouvir</span>
      </button>
      <div className="grid w-full grid-cols-2 gap-2">
        {opts.map((o) => (
          <button key={o} onClick={() => go(o === ptOf(w, locale))} className={`rounded-2xl border-2 p-4 font-bold ${fb !== null && o === ptOf(w, locale) ? "border-success bg-success/10" : "border-border bg-card"}`}>{o}</button>
        ))}
      </div>
      {fb === null && <MicButton key={i} lang={speechLang("pt", locale)} onResult={(a) => a.length && go(isMatch(a, ptAnswers(w)))} />}
      {fb !== null && <p className="font-display text-2xl font-bold">{fb ? "✅ Dominada!" : `💡 ${ptOf(w, locale)}`}</p>}
    </div>
  );
}

function RevengeButton({ count, onClick }: { count: number; onClick: () => void }) {
  if (!count) return null;
  return <button onClick={onClick} className="w-full rounded-2xl border-2 border-accent bg-accent/10 py-4 font-bold">⚔️ Rodada de Revanche · {count} {count === 1 ? "palavra" : "palavras"} (+{REVENGE_POINTS} pts cada)</button>;
}

function FeverRush({ onExit }: { onExit: () => void }) {
  const { locale, feverHigh = 0 } = useProgress();
  const [run, setRun] = useState(0);
  const [time, setTime] = useState(FEVER_ROUND_SECONDS);
  const [cardTime, setCardTime] = useState(FEVER_CARD_SECONDS);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const [i, setI] = useState(0);
  const [flash, setFlash] = useState<null | boolean>(null);
  const [deck, setDeck] = useState(() => easyFirst());
  const [opts, setOpts] = useState<string[]>([]);
  const [missed, setMissed] = useState<Word[]>([]);
  const [revenge, setRevenge] = useState<"no" | "play" | "done">("no");
  const prevHigh = useRef(feverHigh);
  const over = time <= 0;
  const w = deck[i % deck.length]!;
  const fever = isFever(combo);
  const rewards = useGameRewards({ combo, score, previousHigh: prevHigh.current, finished: over, won: score > 0, run });

  useEffect(() => { setOpts(helpOptions(w, locale)); setCardTime(feverCardSeconds(i)); speak(w.en); }, [i, run]);
  useEffect(() => {
    if (over || rewards.paused) return;
    const t = setInterval(() => { setTime((x) => x - 1); setCardTime((c) => c - 1); }, 1000);
    return () => clearInterval(t);
  }, [over, run, rewards.paused]);
  useEffect(() => { if (!over && !rewards.paused && cardTime <= 0) answer(false); }, [cardTime]);
  useEffect(() => {
    if (over && score > prevHigh.current) update((p) => ({ ...p, feverHigh: score, xp: p.xp + Math.round(score / 10) }));
    else if (over) update((p) => ({ ...p, xp: p.xp + Math.round(score / 10) }));
  }, [over]);

  function answer(ok: boolean) {
    if (over || rewards.paused) return;
    tone(ok); setFlash(ok);
    setTimeout(() => setFlash(null), 250);
    if (ok) { setScore((s) => s + feverPoints(combo)); setCombo(combo + 1); setBest(Math.max(best, combo + 1)); }
    else { setCombo(0); setMissed((m) => (m.some((x) => x.id === w.id) ? m : [...m, w])); }
    setI((x) => x + 1);
  }
  function restart() {
    prevHigh.current = Math.max(prevHigh.current, score);
    setMissed([]); setRevenge("no");
    setDeck(easyFirst()); setScore(0); setCombo(0); setBest(0); setI(0); setTime(FEVER_ROUND_SECONDS); setRun((r) => r + 1);
  }

  if (over && revenge === "play") return <Revenge words={missed} onDone={(pts) => { setScore((x) => x + pts); setRevenge("done"); }} />;
  if (over) {
    const high = prevHigh.current;
    const record = score > high;
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        {rewards.chest}
        <Mentor crop="full" celebrating message={record ? "Novo recorde! Que orgulho de ti!" : "Mais uma partida, mais um passo teu!"} />
        <p className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Pontuação</p>
        <h2 className="font-display text-6xl font-bold text-primary">{score}</h2>
        <p className="font-semibold">Recorde: {Math.max(high, score)} · Melhor combo: {best}</p>
        <p className="rounded-2xl bg-secondary px-4 py-3 font-bold">
          {revenge === "done" ? "Revanche feita! Pontos recuperados." : record ? "Novo recorde! Consegues ir ainda mais longe?" : high - score === 0 ? "Empataste com o teu recorde! Só falta 1 ponto." : `Faltaram apenas ${high - score} pontos para bater o teu recorde!`}
        </p>
        {revenge === "no" && <RevengeButton count={missed.length} onClick={() => setRevenge("play")} />}
        <button onClick={restart} className="w-full animate-pulse rounded-3xl bg-primary py-5 font-display text-2xl font-bold text-primary-foreground shadow-[var(--shadow-pop)]">Jogar Novamente ⚡</button>
        <button onClick={onExit} className="w-full rounded-2xl bg-muted py-3 font-bold">Voltar aos jogos</button>
      </div>
    );
  }
  const mult = feverMultiplier(combo);
  return (
    <div className={`flex flex-1 flex-col items-center gap-4 rounded-3xl border-4 p-4 transition-all ${fever ? "animate-pulse border-accent shadow-[0_0_30px_var(--color-accent)]" : "border-transparent"}`}>
      <div className="flex w-full items-center justify-between font-bold">
        <span>⏱️ {time}s</span><span>{score} pts</span><span>🏆 {Math.max(feverHigh, prevHigh.current)}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary transition-all" style={{ width: `${(cardTime / feverCardSeconds(i)) * 100}%` }} />
      </div>
      <div className={`text-center transition-transform ${flash ? "scale-125" : ""}`}>
        <p className="font-display text-5xl font-bold">{combo}×</p>
        <p className={`text-sm font-extrabold uppercase tracking-widest ${fever ? "text-accent" : "text-muted-foreground"}`}>
          {fever ? "🔥 MODO FEBRE 🔥" : "combo"} · {mult}x pontos
        </p>
      </div>
      {rewards.chest}
      <Mentor key={`${combo}-${flash}`} emotion={mentorEmotion(flash, true, combo)} reactionSeed={i} />
      <button onClick={() => speak(w.en)} className={`w-full rounded-3xl border-2 bg-card p-6 text-center ${flash === false ? "border-destructive" : flash ? "border-success" : "border-border"}`}>
        <span className="block font-display text-4xl font-bold">{w.en}</span>
        <span className="mt-1 flex items-center justify-center gap-1 text-sm text-muted-foreground"><Volume2 className="h-4 w-4" />toca para ouvir</span>
      </button>
      <div className="grid w-full grid-cols-2 gap-2">
        {opts.map((o) => (
          <button key={o} onClick={() => answer(o === ptOf(w, locale))} className="rounded-2xl border-2 border-border bg-card p-4 font-bold active:scale-95">{o}</button>
        ))}
      </div>
      <MicButton key={`${run}-${i}`} lang={speechLang("pt", locale)} onResult={(a) => a.length && answer(isMatch(a, ptAnswers(w)))} />
    </div>
  );
}

function MatchMadness({ onExit }: { onExit: () => void }) {
  const { locale, matchHigh = 0 } = useProgress();
  const pool = useRef<Word[]>([]);
  const draw = (taken: Word[]): Word => {
    if (!pool.current.length) pool.current = easyFirst(getPersonalItems()).reverse();
    let w = pool.current.pop()!;
    let guard = 0;
    while (taken.some((t) => t.id === w.id || ptOf(t, locale) === ptOf(w, locale)) && guard++ < 50) {
      if (!pool.current.length) pool.current = shuffle(ALL_WORDS);
      w = pool.current.pop()!;
    }
    return w;
  };
  const fresh = () => { const a: Word[] = []; for (let k = 0; k < MATCH_PAIRS; k++) a.push(draw(a)); return a; };
  const [left, setLeft] = useState<Word[]>([]);
  const [right, setRight] = useState<Word[]>([]);
  const [selL, setSelL] = useState<number | null>(null);
  const [selR, setSelR] = useState<number | null>(null);
  const [hit, setHit] = useState<[number, number] | null>(null);
  const [miss, setMiss] = useState<[number, number] | null>(null);
  const [time, setTime] = useState(MATCH_ROUND_SECONDS);
  const [score, setScore] = useState(0);
  const [pairs, setPairs] = useState(0);
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const [run, setRun] = useState(0);
  const [missed, setMissed] = useState<Word[]>([]);
  const [revenge, setRevenge] = useState<"no" | "play" | "done">("no");
  const last = useRef(Date.now());
  const prevHigh = useRef(matchHigh);
  const over = time <= 0;
  const rewards = useGameRewards({ combo, score, previousHigh: prevHigh.current, finished: over, won: pairs > 0, run });

  useEffect(() => { const a = fresh(); setLeft(a); setRight(shuffle(a)); last.current = Date.now(); }, [run]);
  useEffect(() => {
    if (over || rewards.paused) return;
    const t = setInterval(() => setTime((x) => x - 1), 1000);
    return () => clearInterval(t);
  }, [over, run, rewards.paused]);
  useEffect(() => {
    if (!over) return;
    update((p) => ({ ...p, xp: p.xp + Math.round(score / 10), ...(score > prevHigh.current ? { matchHigh: score } : {}) }));
  }, [over]);

  const tryPair = (l: number, r: number) => {
    if (over || rewards.paused) return;
    const ok = left[l]!.id === right[r]!.id;
    tone(ok);
    if (ok) {
      const now = Date.now();
      setScore((s) => s + matchPoints(combo, now - last.current)); last.current = now;
      setCombo(combo + 1); setBest(Math.max(best, combo + 1)); setPairs((n) => n + 1);
      setHit([l, r]);
      setTimeout(() => {
        const next = draw(left.filter((_, index) => index !== l));
        const replacement = replaceMatchedPair(left, right, l, r, next);
        setLeft(replacement.left); setRight(replacement.right);
        setHit(null);
      }, 250);
    } else { const w = left[l]!; setMissed((m) => (m.some((x) => x.id === w.id) ? m : [...m, w])); setCombo(0); setMiss([l, r]); setTimeout(() => setMiss(null), 350); }
    setSelL(null); setSelR(null);
  };
  const pickL = (k: number) => { if (hit) return; speak(left[k]!.en); if (selR !== null) tryPair(k, selR); else setSelL(k); };
  const pickR = (k: number) => { if (hit) return; if (selL !== null) tryPair(selL, k); else setSelR(k); };
  const restart = () => { prevHigh.current = Math.max(prevHigh.current, score); setScore(0); setPairs(0); setCombo(0); setBest(0); setTime(MATCH_ROUND_SECONDS); setSelL(null); setSelR(null); setMissed([]); setRevenge("no"); pool.current = []; setRun((x) => x + 1); };

  if (over && revenge === "play") return <Revenge words={missed} onDone={(pts) => { setScore((x) => x + pts); setRevenge("done"); }} />;
  if (over) {
    const high = prevHigh.current; const record = score > high;
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        {rewards.chest}
        <Mentor crop="full" celebrating message={record ? "Novo recorde! Que orgulho de ti!" : "Estás a construir uma memória incrível!"} />
        <h2 className="font-display text-6xl font-bold text-primary">{score}</h2>
        <p className="font-semibold">Pares: {pairs} · Melhor combo: {best} · Recorde: {Math.max(high, score)}</p>
        <p className="rounded-2xl bg-secondary px-4 py-3 font-bold">{revenge === "done" ? "Revanche feita! Pontos recuperados." : record ? "Novo recorde!" : `Faltaram ${high - score} pontos para o teu recorde!`}</p>
        {revenge === "no" && <RevengeButton count={missed.length} onClick={() => setRevenge("play")} />}
        <button onClick={restart} className="w-full animate-pulse rounded-3xl bg-primary py-5 font-display text-2xl font-bold text-primary-foreground shadow-[var(--shadow-pop)]">Jogar Novamente ⚡</button>
        <button onClick={onExit} className="w-full rounded-2xl bg-muted py-3 font-bold">Voltar aos jogos</button>
      </div>
    );
  }
  const cls = (sel: boolean, h: boolean, m: boolean) =>
    `min-h-16 rounded-2xl border-2 p-3 text-center font-bold transition-all ${h ? "scale-105 border-success bg-success/20 opacity-0" : m ? "animate-shake border-destructive bg-destructive/10" : sel ? "border-primary bg-primary/10" : "border-border bg-card"}`;
  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-between font-bold">
        <span>⏱️ {time}s</span><span>{combo}× combo</span><span>{score} pts</span>
      </div>
      {rewards.chest}
      <Mentor key={`${combo}-${!!miss}`} emotion={mentorEmotion(miss ? false : hit ? true : null, true, combo)} reactionSeed={pairs} />
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">{left.map((w, k) => <button key={k} onClick={() => pickL(k)} className={`w-full ${cls(selL === k, hit?.[0] === k, miss?.[0] === k)}`}>{w.en}</button>)}</div>
        <div className="space-y-2">{right.map((w, k) => <button key={k} onClick={() => pickR(k)} className={`w-full ${cls(selR === k, hit?.[1] === k, miss?.[1] === k)}`}>{ptOf(w, locale)}</button>)}</div>
      </div>
      <p className="text-center text-sm text-muted-foreground">🏆 Recorde: {Math.max(matchHigh, prevHigh.current)}</p>
    </div>
  );
}

/** Casual 60s games: "clock" (Portuguese → tap English) and "sounds" (audio only → tap the word heard). */
function Casual60({ mode, onExit }: { mode: "clock" | "sounds"; onExit: () => void }) {
  const { locale, casualHigh = 0 } = useProgress();
  const [run, setRun] = useState(0);
  const [time, setTime] = useState(60);
  const [deck, setDeck] = useState(() => easyFirst());
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hits, setHits] = useState(0);
  const [best, setBest] = useState(0);
  const [flash, setFlash] = useState<null | boolean>(null);
  const prevHigh = useRef(casualHigh);
  const over = time <= 0;
  const w = deck[i % deck.length]!;
  const rewards = useGameRewards({ combo: best, score, previousHigh: prevHigh.current, finished: over, won: hits > 0, run });
  const [opts, setOpts] = useState<string[]>([]);
  useEffect(() => {
    // Sound mode uses look-alike distractors (same first letter or length) to train the ear.
    const pool = ALL_WORDS.filter((x) => x.id !== w.id && x.en !== w.en);
    const near = mode === "sounds" ? pool.filter((x) => x.en[0] === w.en[0] || Math.abs(x.en.length - w.en.length) <= 1) : pool;
    setOpts(shuffle([w.en, ...shuffle(near.length >= 3 ? near : pool).slice(0, 3).map((x) => x.en)]));
    if (mode === "sounds") speak(w.en);
  }, [i, run]);
  useEffect(() => {
    if (over || rewards.paused) return;
    const t = setInterval(() => setTime((x) => x - 1), 1000);
    return () => clearInterval(t);
  }, [over, run, rewards.paused]);
  useEffect(() => {
    if (!over) return;
    sfx("win");
    update((p) => ({ ...p, xp: p.xp + Math.round(score / 10), casualHigh: Math.max(p.casualHigh ?? 0, score) }));
  }, [over]);
  function pick(o: string) {
    if (over || rewards.paused) return;
    const ok = o === w.en;
    const next = ok ? combo + 1 : 0;
    if (ok && comboMilestone(next)) sfx("combo"); else tone(ok);
    setFlash(ok); setTimeout(() => setFlash(null), 200);
    if (ok) { setScore((x) => x + feverPoints(combo)); setHits((h) => h + 1); }
    setCombo(next); setBest((value) => Math.max(value, next));
    recordAnswer(w.id, ok, true);
    setI((x) => x + 1);
  }
  function restart() {
    prevHigh.current = Math.max(prevHigh.current, score);
    setDeck(easyFirst()); setI(0); setScore(0); setCombo(0); setBest(0); setHits(0); setTime(60); setRun((r) => r + 1);
  }
  if (over) {
    const record = score > prevHigh.current;
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        {rewards.chest}
        <Mentor crop="full" celebrating message={record ? "Novo recorde! Que orgulho de ti!" : "Olha quantas palavras já reconheces!"} />
        <h2 className="font-display text-6xl font-bold text-primary">{score}</h2>
        <p className="font-semibold">{hits} acertos · Recorde: {Math.max(prevHigh.current, score)}</p>
        <p className="rounded-2xl bg-secondary px-4 py-3 font-bold">{record ? "Novo recorde! Estás em chamas! 🔥" : `${cheer(score)} Faltaram ${prevHigh.current - score} pontos para o recorde.`}</p>
        <button onClick={restart} className="w-full animate-pulse rounded-3xl bg-primary py-5 font-display text-2xl font-bold text-primary-foreground shadow-[var(--shadow-pop)]">Você está voando! Mais 60 segundos ⚡</button>
        <button onClick={onExit} className="w-full rounded-2xl bg-muted py-3 font-bold">Voltar aos jogos</button>
      </div>
    );
  }
  return (
    <div className={`flex flex-1 flex-col items-center gap-5 rounded-3xl border-4 p-4 ${combo >= 5 ? "border-accent shadow-[0_0_24px_var(--color-accent)]" : "border-transparent"}`}>
      <div className="flex w-full justify-between font-bold"><span>⏱️ {time}s</span><span>{score} pts</span><span>{combo >= 3 ? `🔥 ${combo}x` : `${combo}x`}</span></div>
      {rewards.chest}
      <Mentor key={`${combo}-${flash}`} emotion={mentorEmotion(flash, true, combo)} reactionSeed={i} />
      <button onClick={() => speak(w.en)} className={`w-full rounded-3xl border-2 bg-card p-8 text-center transition ${flash === false ? "animate-shake border-destructive" : flash ? "scale-105 border-success" : "border-border"}`}>
        {mode === "clock"
          ? <span className="block font-display text-4xl font-bold">{ptOf(w, locale)}</span>
          : <span className="flex flex-col items-center gap-2 font-display text-2xl font-bold"><Volume2 className="h-12 w-12 text-primary" />Toca para ouvir de novo</span>}
      </button>
      <div className="grid w-full grid-cols-2 gap-2">
        {opts.map((o) => <button key={o} onClick={() => pick(o)} className="rounded-2xl border-2 border-border bg-card p-4 font-bold active:scale-95">{o}</button>)}
      </div>
    </div>
  );
}
