import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Mic, Save, Square, Trash2, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { startRecording, type Recording, type RecordedTake } from "@/lib/mirror";
import { cancelSpeech, speak } from "@/lib/speech";
import { comparisonTakes, deleteVoiceTake, listVoiceTakes, saveVoiceTake, type VoiceTake } from "@/lib/voice-capsules";

export function SaveVoiceCapsule({ text, lang, take, onSaved }: { text: string; lang: string; take: RecordedTake; onSaved?: (saved: VoiceTake) => void }) {
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");
  return <div className="mt-3 space-y-2">
    <Button variant="outline" disabled={!take.blob || state !== "idle"} className="h-auto w-full whitespace-normal py-3" onClick={async () => {
      if (!take.blob) return;
      setState("saving"); setError("");
      const saved: VoiceTake = { id: crypto.randomUUID(), text, lang, created: Date.now(), seconds: take.seconds, blob: take.blob };
      try { await saveVoiceTake(saved); setState("saved"); onSaved?.(saved); }
      catch (err) { setState("idle"); setError(err instanceof Error ? err.message : "Não consegui guardar a gravação."); }
    }}>{state === "saved" ? <Check /> : <Save />}{state === "saved" ? "Guardada na cápsula" : state === "saving" ? "A guardar…" : "Guardar esta voz para comparar depois"}</Button>
    <p className="text-xs text-muted-foreground">Só neste aparelho, sem enviar a tua voz. <Link to="/voz" className="font-bold text-primary underline">Minhas cápsulas</Link></p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}

function TakeAudio({ take, label }: { take: VoiceTake; label: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const next = URL.createObjectURL(take.blob); setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [take.blob]);
  return <div className="min-w-0 py-3">
    <p className="font-bold">{label}</p>
    <p className="mb-2 text-xs text-muted-foreground">{new Date(take.created).toLocaleString("pt")} · {take.seconds.toFixed(1)} s</p>
    {url && <audio aria-label={`${label}: ${take.text}`} className="h-10 w-full" src={url} controls preload="metadata" onPlay={(event) => {
      cancelSpeech();
      document.querySelectorAll("audio").forEach((audio) => { if (audio !== event.currentTarget) audio.pause(); });
    }} />}
  </div>;
}

export function VoiceCapsule({ text, lang = "en-US" }: { text: string; lang?: string }) {
  const [takes, setTakes] = useState<VoiceTake[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [level, setLevel] = useState(0);
  const [take, setTake] = useState<RecordedTake | null>(null);
  const [oldId, setOldId] = useState("");
  const rec = useRef<Recording | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    void listVoiceTakes().then((all) => { if (mounted.current) setTakes(comparisonTakes(all, text, lang)); }).catch((err: unknown) => {
      if (mounted.current) setError(err instanceof Error ? err.message : "Não consegui abrir a cápsula.");
    }).finally(() => { if (mounted.current) setLoading(false); });
    return () => { mounted.current = false; clearTimeout(timer.current); void rec.current?.stop(); };
  }, [text, lang]);
  async function finish() {
    clearTimeout(timer.current);
    const current = rec.current; rec.current = null;
    if (!current) return;
    const result = await current.stop();
    if (!mounted.current) return;
    setRecording(false); setTake(result);
    if (!result.blob) setError("Não chegou áudio à gravação. Verifica o microfone e tenta outra vez.");
  }
  async function record() {
    cancelSpeech(); document.querySelectorAll("audio").forEach((audio) => audio.pause());
    setError(""); setTake(null); setRecording(true);
    const current = startRecording((value) => { if (mounted.current) setLevel(value); }); rec.current = current;
    if (!(await current.ready)) {
      rec.current = null;
      if (mounted.current) { setRecording(false); setError("Não consegui abrir o microfone. Termina outra gravação ou escuta, e ativa o Microfone no cadeado 🔒 do navegador."); }
      return;
    }
    if (!mounted.current) { void current.stop(); return; }
    timer.current = setTimeout(() => void finish(), 15000);
  }
  const first = takes.find((item) => item.id === oldId) ?? takes[0];
  const latest = takes.at(-1);
  return <section className="w-full border-t border-border pt-4 text-left" aria-label={`Cápsula da voz: ${text}`}>
    <h3 className="font-display text-xl font-bold">🎙️ A tua voz, antes e depois</h3>
    <p className="mt-1 break-words font-semibold">{text}</p>
    {loading ? <p role="status" className="py-3 text-sm text-muted-foreground">A abrir as tuas gravações…</p> : <>
      {!first && <p className="my-2 text-sm text-muted-foreground">A primeira gravação é o teu ponto de partida. Cada tentativa conta.</p>}
      {first && <>
        {takes.length > 2 && <div className="my-2 flex flex-wrap gap-2" aria-label="Gravações antigas">{takes.slice(0, -1).map((item, index) => <Button key={item.id} size="sm" variant={first.id === item.id ? "secondary" : "outline"} onClick={() => setOldId(item.id)}>Tentativa {index + 1}</Button>)}</div>}
        <TakeAudio key={first.id} take={first} label="Antes · a minha voz" />
        {latest && latest.id !== first.id && <TakeAudio key={latest.id} take={latest} label="Depois · a minha voz" />}
        {takes.length === 1 && <p className="mb-3 text-sm text-muted-foreground">Grava a mesma frase outra vez para ouvires as duas lado a lado.</p>}
      </>}
    </>}
    <div className="my-3 flex flex-wrap gap-2">
      <Button disabled={loading} onClick={() => recording ? void finish() : void record()}>{recording ? <Square /> : <Mic />}{recording ? "Parar gravação" : takes.length ? "Gravar a voz de agora" : "Gravar a primeira tentativa"}</Button>
      <Button variant="secondary" disabled={recording} aria-label={`Ouvir referência: ${text}`} onClick={() => {
        document.querySelectorAll("audio").forEach((audio) => audio.pause()); speak(text, { lang });
      }}><Volume2 />Referência {lang.startsWith("en") ? "🇺🇸" : ""}</Button>
    </div>
    {recording && <div role="status" className="flex items-center gap-3 text-destructive"><span className="flex h-10 items-center gap-1" aria-hidden="true">{[0.5, 0.8, 1, 0.7, 0.5].map((factor, i) => <span key={i} className="w-1.5 rounded-full bg-destructive transition-[height] duration-75" style={{ height: `${Math.max(12, Math.min(100, level * factor * 140))}%` }} />)}</span>Gravando… fala agora</div>}
    {take?.blob && <>
      <TakeAudio take={{ id: "preview", text, lang, created: Date.now(), seconds: take.seconds, blob: take.blob }} label="Nova tentativa" />
      <SaveVoiceCapsule key={take.url} text={text} lang={lang} take={take} onSaved={(saved) => { setTakes((all) => [...all, saved]); setTake(null); }} />
    </>}
    {error && <p role="alert" className="my-2 text-sm text-destructive">{error}</p>}
    {!!takes.length && <div className="mt-4 divide-y divide-border">{takes.map((item, index) => <div key={item.id} className="flex items-center justify-between gap-2 py-2 text-xs text-muted-foreground">
      <span>Tentativa {index + 1} · {new Date(item.created).toLocaleDateString("pt")}</span>
      <Button size="icon" variant="ghost" disabled={recording} title="Apagar gravação" aria-label={`Apagar tentativa ${index + 1}`} onClick={async () => {
        if (!window.confirm("Apagar esta gravação da tua voz?")) return;
        try { await deleteVoiceTake(item.id); setTakes((all) => all.filter((other) => other.id !== item.id)); }
        catch (err) { setError(err instanceof Error ? err.message : "Não consegui apagar."); }
      }}><Trash2 /></Button>
    </div>)}</div>}
  </section>;
}