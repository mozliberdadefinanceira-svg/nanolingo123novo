import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Shell } from "@/components/Shell";
import { Mentor } from "@/components/Mentor";
import { VoiceCapsule } from "@/components/VoiceCapsule";
import { AudioInstruction } from "@/components/AudioInstruction";
import { Button } from "@/components/ui/button";
import { capsuleKey, deleteAllVoiceTakes, listVoiceTakes, type VoiceTake } from "@/lib/voice-capsules";

export const Route = createFileRoute("/_authenticated/voz")({
  head: () => ({ meta: [
    { title: "Cápsula da Minha Voz — NanoLingo" },
    { name: "description", content: "Ouve a tua primeira tentativa e a voz de agora, com gravações privadas guardadas só no teu aparelho." },
    { property: "og:title", content: "Cápsula da Minha Voz — NanoLingo" },
    { property: "og:description", content: "Antes e depois: celebra a evolução da tua voz em inglês." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Capsules,
});
function Capsules() {
  const [groups, setGroups] = useState<VoiceTake[]>([]);
  const [selected, setSelected] = useState<{ text: string; lang: string }>({ text: "Hello", lang: "en-US" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let live = true;
    void listVoiceTakes().then((takes) => {
      if (!live) return;
      const next = [...new Map(takes.map((take) => [capsuleKey(take.text, take.lang), take])).values()];
      setGroups(next);
      if (next[0]) setSelected({ text: next[0].text, lang: next[0].lang });
    }).catch((err: unknown) => { if (live) setError(err instanceof Error ? err.message : "Não consegui abrir as gravações."); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [revision]);
  return <Shell>
    <h1 className="font-display text-3xl font-bold">Cápsula da Minha Voz</h1>
    <Mentor message="Ouve o teu caminho. Cada tentativa tem valor — tenho orgulho de ti!" />
    <AudioInstruction auto={false} text="Aqui podes ouvir a tua voz antiga e gravar a mesma frase de novo. Toca em Guardar para conservar a nova tentativa. As gravações ficam só neste aparelho; podes apagá-las quando quiseres." />
    <p className="mb-4 text-sm text-muted-foreground">Privada e local. Não é uma nota de pronúncia: é a tua própria voz, em dois momentos. Limpar os dados do navegador ou mudar de aparelho não conserva estas gravações.</p>
    {loading && <p role="status">A abrir a cápsula…</p>}
    {error && <p role="alert" className="my-2 text-sm text-destructive">{error}</p>}
    <div className="mb-4 flex flex-wrap gap-2">{groups.map((take) => <Button key={capsuleKey(take.text, take.lang)} variant={capsuleKey(selected.text, selected.lang) === capsuleKey(take.text, take.lang) ? "secondary" : "outline"} className="h-auto max-w-full whitespace-normal py-2 text-left" onClick={() => setSelected({ text: take.text, lang: take.lang })}>{take.text}</Button>)}</div>
    {!loading && <VoiceCapsule key={`${capsuleKey(selected.text, selected.lang)}:${revision}`} {...selected} />}
    <Button variant="ghost" className="mt-6 text-destructive" onClick={async () => {
      if (!window.confirm("Apagar todas as gravações da tua voz neste aparelho? Não é possível recuperar.")) return;
      try { await deleteAllVoiceTakes(); setRevision((value) => value + 1); setSelected({ text: "Hello", lang: "en-US" }); }
      catch { setError("Não consegui apagar as gravações. Tenta novamente."); }
    }}><Trash2 />Apagar todas as gravações</Button>
  </Shell>;
}