import { useState } from "react";
import { Mic, Play } from "lucide-react";
import { listen, recognitionSupported, isMobileDevice, LISTEN_MESSAGES, type ListenError } from "@/lib/speech";
import { startRecording, recorderSupported } from "@/lib/mirror";

type Row = { label: string; ok: boolean | null; detail: string };

/** Microphone diagnosis: support, permission, connection, online recognition and offline recording. */
export function MicCheck({ lang }: { lang: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [running, setRunning] = useState(false);
  const [take, setTake] = useState<string | null>(null);
  const [level, setLevel] = useState(0);

  async function run() {
    setRunning(true); setTake(null);
    const out: Row[] = [];
    const push = (r: Row) => { out.push(r); setRows([...out]); };
    const supported = recognitionSupported();
    push({ label: "Reconhecimento de voz", ok: supported, detail: supported ? "Este navegador suporta." : "Este navegador não reconhece voz (comum dentro do WhatsApp/Facebook). Abre no Chrome (Android) ou Safari (iPhone). A prática offline continua a funcionar." });
    let perm = "desconhecida";
    try { perm = (await navigator.permissions.query({ name: "microphone" as PermissionName })).state; } catch { /* Safari: unknown until asked */ }
    push({ label: "Permissão do microfone", ok: perm === "denied" ? false : perm === "granted" ? true : null,
      detail: perm === "denied" ? "Bloqueada. Toca no cadeado 🔒 junto ao endereço → Permissões → Microfone: Permitir." : perm === "granted" ? "Permitida." : "Vai ser pedida no teste — toca em Permitir." });
    const online = navigator.onLine;
    push({ label: "Internet", ok: online, detail: online ? "Ligada." : "Sem ligação. O reconhecimento online não funciona, mas a prática de voz offline sim." });
    if (supported && online && perm !== "denied") {
      push({ label: "Escuta online", ok: null, detail: "⏳ A ligar microfone… espera o sinal." });
      let err: ListenError | null = null;
      const l = listen(lang, { onError: (e) => { err = e; }, onReady: (r) => { if (!r) return; out.pop(); push({ label: "Escuta online", ok: null, detail: "🟢 Pode falar agora: “Hello, how are you?”" }); }, maxMs: isMobileDevice() ? 9000 : 7000, silenceMs: 1200 });
      const heard = await l.promise;
      out.pop();
      const e = err as ListenError | null;
      push({ label: "Escuta online", ok: heard.length > 0, detail: heard.length ? `Ouvi: “${heard[0]}”. O reconhecimento funciona!` : LISTEN_MESSAGES[e ?? "no-speech"] });
    }
    if (perm !== "denied") {
      if (!recorderSupported()) push({ label: "Gravação offline", ok: false, detail: "Este navegador não permite gravar áudio. Podes praticar em voz alta e confirmar." });
      else {
        push({ label: "Gravação offline (3 s)", ok: null, detail: "A gravar… diz qualquer coisa." });
        let peak = 0;
        const r = startRecording((v) => { peak = Math.max(peak, v); setLevel(v); });
        const okMic = await r.ready;
        if (okMic) await new Promise((res) => setTimeout(res, 3000));
        const { url } = await r.stop();
        out.pop();
        const loud = peak > 0.08;
        push({ label: "Gravação offline", ok: okMic && !!url && loud,
          detail: !okMic ? "Não consegui abrir o microfone. Fecha apps que o estejam a usar e confirma a permissão no cadeado 🔒."
            : !url ? "O microfone abriu mas não gravou nada. Tenta outra vez."
            : loud ? "Gravou bem — funciona sem internet. Toca abaixo para te ouvires." : "Gravou, mas muito baixo. Aproxima o telemóvel da boca." });
        if (url) setTake(url);
      }
    }
    setRunning(false);
  }

  return (
    <section id="microfone" className="mt-8 scroll-mt-6">
      <h2 className="mb-2 font-bold">Diagnóstico do microfone</h2>
      <button onClick={run} disabled={running} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 font-bold text-primary-foreground disabled:opacity-60">
        <Mic className="h-5 w-5" />{running ? "A testar…" : "Testar o microfone"}
      </button>
      {running && level > 0 && <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className="h-full bg-destructive transition-[width] duration-75" style={{ width: `${Math.min(100, level * 100)}%` }} /></div>}
      {rows && <ul className="mt-3 space-y-2" aria-live="polite">
        {rows.map((r) => <li key={r.label} className="rounded-2xl bg-card p-3 text-sm"><b>{r.ok === null ? "⏳" : r.ok ? "✅" : "⚠️"} {r.label}</b><p className="text-muted-foreground">{r.detail}</p></li>)}
      </ul>}
      {take && !running && <button onClick={() => void new Audio(take).play()} className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-secondary py-2 font-bold text-secondary-foreground"><Play className="h-4 w-4" />Ouvir a minha gravação</button>}
    </section>
  );
}
