import { useVoiceCapture } from "@/hooks/use-voice-capture";
import { VoiceLive } from "@/components/VoiceLive";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, Mic, Plus, Trash2, Volume2 } from "lucide-react";
import { Shell, Dot } from "@/components/Shell";
import { Session, lessonSteps } from "@/components/Session";
import { PronunciationGuide } from "@/components/PronunciationGuide";
import { WordVisual } from "@/components/WordVisual";
import { THINGS, ptOf } from "@/lib/content";
import { recognitionSupported, speak, speechLang } from "@/lib/speech";
import { useProgress, statusOf } from "@/lib/progress";
import { pronunciationGuide } from "@/lib/pronunciation";
import { addPersonalItem, createPersonalItem, removePersonalItem, translateObjectName, usePersonalItems } from "@/lib/personal";
import { AudioInstruction } from "@/components/AudioInstruction";

export const Route = createFileRoute("/_authenticated/coisas")({
  head: () => ({ meta: [
    { title: "Minhas Coisas — NanoLingo" },
    { name: "description", content: "Fotografa os teus objetos, aprende os nomes em inglês americano e pratica com voz e pronúncia guiada." },
    { property: "og:title", content: "Minhas Coisas — NanoLingo" },
    { property: "og:description", content: "O teu vocabulário pessoal com foto, áudio e guia de pronúncia." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Things,
});

function Things() {
  const p = useProgress();
  const personal = usePersonalItems();
  const [open, setOpen] = useState<string | null>(null);
  const [practice, setPractice] = useState<"personal" | "category" | null>(null);
  const [adding, setAdding] = useState(false);
  const cat = THINGS.find((c) => c.id === open);
  if (practice)
    return <Shell nav={false}><button onClick={() => setPractice(null)} className="mb-4" aria-label="Voltar"><ArrowLeft /></button>
      <Session initial={lessonSteps(practice === "personal" ? personal : cat?.words ?? [])} onFinish={() => setPractice(null)} /></Shell>;
  return (
    <Shell>
      {cat ? (
        <>
          <button onClick={() => setOpen(null)} className="mb-4 flex items-center gap-1 font-semibold"><ArrowLeft className="h-5 w-5" />Voltar</button>
          <h1 className="mb-4 font-display text-3xl font-bold">{cat.emoji} {cat.title}</h1>
          <div className="space-y-2">
            {cat.words.map((w) => (
              <button key={w.id} onClick={() => speak(w.en)} className="flex w-full items-center gap-3 rounded-2xl border-2 border-border bg-card p-4 text-left">
                <Dot s={statusOf(p, w.id)} />
                <span className="flex-1"><b className="block">{w.en}</b><span className="text-sm text-muted-foreground">{ptOf(w, p.locale)}</span></span>
                <Volume2 className="h-5 w-5 text-primary" />
              </button>
            ))}
          </div>
          <button onClick={() => setPractice("category")} className="mt-6 w-full rounded-2xl bg-primary py-4 font-bold text-primary-foreground">Praticar com a voz</button>
        </>
      ) : (
        <>
          <div className="mb-5 flex items-start justify-between gap-3">
            <div><h1 className="font-display text-3xl font-bold">Minhas Coisas</h1><p className="text-sm text-muted-foreground">Os objetos da tua rotina entram no aquecimento e nas lições.</p></div>
            <button onClick={() => setAdding(true)} className="flex shrink-0 items-center gap-1 rounded-2xl bg-primary px-3 py-2 text-sm font-bold text-primary-foreground"><Plus className="h-4 w-4" />Novo</button>
          </div>

          <section aria-labelledby="personal-title" className="mb-8">
            <h2 id="personal-title" className="mb-3 font-display text-xl font-bold">Meus objetos pessoais</h2>
            <div className="space-y-3">
              {personal.map((item) => (
                <article key={item.id} className="flex items-center gap-3 rounded-3xl border-2 border-border bg-card p-3">
                  <WordVisual word={item} size="small" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg font-bold">{item.en}</p>
                    <p className="text-sm text-muted-foreground">{ptOf(item, p.locale)} · <span className="font-semibold text-primary">{pronunciationGuide(item.en)}</span></p>
                  </div>
                  <Dot s={statusOf(p, item.id)} />
                  <button onClick={() => speak(item.en)} aria-label={`Ouvir ${item.en}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground"><Volume2 className="h-5 w-5" /></button>
                  {item.custom && <button onClick={() => removePersonalItem(item.id)} aria-label={`Remover ${item.en}`} className="text-muted-foreground"><Trash2 className="h-4 w-4" /></button>}
                </article>
              ))}
            </div>
            <button onClick={() => setPractice("personal")} className="mt-4 w-full rounded-2xl bg-primary py-3 font-bold text-primary-foreground">Praticar meus objetos</button>
          </section>

          <h2 className="mb-3 font-display text-xl font-bold">Explorar por categoria</h2>
          <div className="grid grid-cols-2 gap-3">
            {THINGS.map((c) => (
              <button key={c.id} onClick={() => setOpen(c.id)} className="flex flex-col items-center gap-2 rounded-3xl border-2 border-border bg-card p-6">
                <span className="text-5xl">{c.emoji}</span><b className="font-display text-lg">{c.title}</b>
                <span className="text-xs text-muted-foreground">{c.words.length} palavras</span>
              </button>
            ))}
          </div>
        </>
      )}
      {adding && <AddObject locale={p.locale} onClose={() => setAdding(false)} />}
    </Shell>
  );
}

async function resizePhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("image")); image.src = url; });
    const scale = Math.min(1, 480 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.78);
  } finally { URL.revokeObjectURL(url); }
}

function AddObject({ locale, onClose }: { locale: "mz" | "br"; onClose: () => void }) {
  const [name, setName] = useState("");
  const [english, setEnglish] = useState("");
  const [editedEnglish, setEditedEnglish] = useState(false);
  const [photo, setPhoto] = useState("");
  const [error, setError] = useState("");
  const voice = useVoiceCapture();
  const listening = voice.on;
  const [voiceSupported, setVoiceSupported] = useState(false);
  useEffect(() => { setVoiceSupported(recognitionSupported()); return () => voice.stop(); }, []);

  const updateName = (value: string) => {
    setName(value);
    if (!editedEnglish) setEnglish(translateObjectName(value) ?? "");
  };
  const hearName = async () => {
    if (listening) return voice.stop();
    const alternatives = await voice.capture(speechLang("pt", locale));
    if (alternatives[0]) updateName(alternatives[0]);
  };
  const save = () => {
    if (!name.trim() || !english.trim()) return;
    try {
      addPersonalItem(createPersonalItem(name, english, photo || undefined));
      speak(english);
      onClose();
    } catch { setError("Não foi possível guardar a foto. Tenta uma imagem mais pequena."); }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-background/95 px-5 py-6" role="dialog" aria-modal="true" aria-labelledby="add-object-title">
      <div className="mx-auto max-w-md rounded-3xl border-2 border-border bg-card p-5 shadow-[var(--shadow-pop)]">
        <div className="mb-4 flex items-center justify-between"><h2 id="add-object-title" className="font-display text-2xl font-bold">Novo objeto pessoal</h2><button onClick={onClose} className="font-bold text-muted-foreground">Fechar</button></div>
        <AudioInstruction firstVisitKey="object-form" text={name.trim() ? (english.trim() ? "Confere o nome e a tradução. Agora toca em Guardar e ouvir. A foto é opcional." : "Agora escreve a tradução em inglês no campo abaixo.") : "Escreve o nome do objeto em português. Se houver microfone, podes dizer o nome. A foto é opcional; depois confere a tradução e toca em Guardar e ouvir."} />
        <label className={`flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-3xl border-2 border-dashed border-primary bg-secondary font-bold text-secondary-foreground ${photo ? "h-48" : ""}`}>
          {photo ? <img src={photo} alt="Objeto escolhido" className="h-full max-h-44 w-full object-cover" /> : <><Camera className="h-9 w-9" />Tirar foto ou escolher imagem<span className="text-xs font-semibold opacity-70">Opcional — sem foto usamos um ícone</span></>}
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            try { setPhoto(await resizePhoto(file)); setError(""); } catch { setError("Não consegui abrir esta imagem."); }
          }} />
        </label>
        <label className="mt-4 block text-sm font-bold" htmlFor="object-name">Nome em português</label>
        <div className="mt-1 flex gap-2">
          <input id="object-name" value={name} onChange={(event) => updateName(event.target.value)} placeholder="Ex.: chave" className="min-w-0 flex-1 rounded-2xl border-2 border-border bg-background px-4 py-3 outline-none focus:border-primary" />
          {voiceSupported && <button onClick={hearName} aria-label="Dizer nome do objeto" className={`grid h-12 w-12 place-items-center rounded-full text-primary-foreground ${listening ? "animate-pulse bg-accent" : "bg-primary"}`}><Mic className="h-5 w-5" /></button>}
        </div>
        <div className="mt-2 flex justify-center"><VoiceLive on={voice.on} ready={voice.ready} speaking={voice.speaking} interim={voice.interim} message={voice.message} error={voice.error} onKeyboard={() => { voice.clear(); document.getElementById("object-name")?.focus(); }} /></div>
        <label className="mt-4 block text-sm font-bold" htmlFor="object-english">Tradução em inglês americano</label>
        <input id="object-english" value={english} onChange={(event) => { setEnglish(event.target.value); setEditedEnglish(true); }} placeholder={name && !translateObjectName(name) ? "Escreve a tradução" : "Sugestão automática"} className="mt-1 w-full rounded-2xl border-2 border-border bg-background px-4 py-3 outline-none focus:border-primary" />
        <p className="mt-1 text-xs text-muted-foreground">A sugestão funciona offline para objetos comuns e pode ser editada.</p>
        {english.trim() && <div className="mt-4"><PronunciationGuide text={english.trim()} /></div>}
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-destructive">{error}</p>}
        <button disabled={!name.trim() || !english.trim()} onClick={save} className="mt-5 w-full rounded-2xl bg-primary py-4 font-bold text-primary-foreground disabled:opacity-40">Guardar e ouvir</button>
      </div>
    </div>
  );
}
