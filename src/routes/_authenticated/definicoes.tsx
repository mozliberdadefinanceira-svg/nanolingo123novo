import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { countryOf } from "@/lib/account";
import { flushAndForget } from "@/lib/cloud-sync";
import { Shell } from "@/components/Shell";
import { MicCheck } from "@/components/MicCheck";
import { T, type Locale } from "@/lib/content";
import { useProgress, update, DEFAULT } from "@/lib/progress";
import { Button } from "@/components/ui/button";
import { guidanceVoiceOn } from "@/lib/guidance";

export const Route = createFileRoute("/_authenticated/definicoes")({
  head: () => ({ meta: [
    { title: "Definições — NanoLingo" },
    { name: "description", content: "Escolhe Português de Moçambique ou do Brasil e gere o teu progresso." },
    { property: "og:title", content: "Definições — NanoLingo" },
    { property: "og:description", content: "Definições do NanoLingo." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ]}),
  component: Settings,
});

function Account() {
  const nav = useNavigate();
  const queryClient = useQueryClient();
  const [me, setMe] = useState<{ name: string; country: string; contact: string } | null>(null);
  const [exitError, setExitError] = useState("");
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { void (async () => {
    const { data } = await supabase.auth.getSession();
    const u = data.session?.user; if (!u) return;
    const { data: prof } = await supabase.from("profiles").select("name, country, contact_method").eq("id", u.id).maybeSingle();
    const email = u.email ?? "";
    setMe({ name: prof?.name ?? "", country: prof?.country ?? "MZ", contact: prof?.contact_method === "phone" || email.endsWith("@telefone.nanolingo.app") ? "+" + email.split("@")[0] : email });
  })(); }, []);
  async function signOut() {
    if (!confirm("Sair da conta neste aparelho?")) return;
    setLeaving(true); setExitError("");
    try {
    await flushAndForget();
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw new Error("Não consegui terminar a sessão. Tenta novamente.");
    await nav({ to: "/auth", replace: true });
    } catch (error) { setExitError(error instanceof Error ? error.message : "Não consegui sair. Tenta novamente."); }
    finally { setLeaving(false); }
  }
  const c = me ? countryOf(me.country) : null;
  return (
    <section className="mb-8 rounded-2xl border-2 border-border bg-card p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">A minha conta</p>
      <p className="mt-1 font-display text-xl font-bold">{me?.name || "…"}</p>
      <p className="text-sm text-muted-foreground">{c ? `${c.flag} ${c.name} · ${me?.contact}` : ""}</p>
      <p className="mt-2 text-xs text-muted-foreground">☁️ O teu progresso é guardado na nuvem e volta quando entrares noutro aparelho.</p>
      <Button variant="ghost" disabled={leaving} onClick={() => void signOut()} className="mt-3 text-sm font-bold text-destructive">{leaving ? "A guardar e sair…" : "Sair da conta"}</Button>
      {exitError && <p role="alert" className="mt-2 text-sm text-destructive">{exitError}</p>}
    </section>
  );
}

function Settings() {
  const p = useProgress();
  return (
    <Shell>
      <h1 className="mb-6 font-display text-3xl font-bold">Definições</h1>
      <Account />
      <h2 className="mb-2 font-bold">Idioma de apoio</h2>
      <div className="space-y-2">
        {(["mz", "br"] as Locale[]).map((l) => (
          <button key={l} onClick={() => update((q) => ({ ...q, locale: l }))}
            className={`flex w-full items-center gap-3 rounded-2xl border-2 p-4 font-semibold ${p.locale === l ? "border-primary bg-primary/10" : "border-border bg-card"}`}>
            {l === "mz" ? "🇲🇿" : "🇧🇷"} {T[l].settingsLang}
          </button>
        ))}
      </div>
      <h2 className="mb-2 mt-8 font-bold">Voz do NanoLingo</h2>
      <button role="switch" aria-checked={p.mentorVoice !== false} onClick={() => update((q) => ({ ...q, mentorVoice: q.mentorVoice === false }))}
        className={`flex w-full items-center justify-between rounded-2xl border-2 p-4 font-semibold ${p.mentorVoice !== false ? "border-primary bg-primary/10" : "border-border bg-card"}`}>
        <span>{p.mentorVoice !== false ? "🔊 O NanoLingo fala comigo" : "🔇 NanoLingo silenciado"}</span>
        <span className="text-sm text-muted-foreground">{p.mentorVoice !== false ? "Ativada" : "Silenciada"}</span>
      </button>
      <p className="mt-1 text-xs text-muted-foreground">Só afeta as falas do mascote; os áudios das lições continuam.</p>
      <h2 className="mb-2 mt-8 font-bold">Voz das instruções</h2>
      <Button variant="outline" role="switch" aria-label="Voz das instruções" aria-checked={guidanceVoiceOn(p)} className="h-auto w-full justify-between whitespace-normal py-4 text-left" onClick={() => update((q) => ({ ...q, guidanceVoice: !guidanceVoiceOn(q) }))}>
        <span>Orientação falada em português</span><span>{guidanceVoiceOn(p) ? "Ativada" : "Silenciada"}</span>
      </Button>
      <MicCheck lang="en-US" />
      <Link to="/planos" className="mt-6 block border-t border-border py-4 font-bold text-primary">💳 Planos e pagamento</Link>
      <Link to="/convidar" className="mt-6 block border-t border-border py-4 font-bold text-primary">🎁 Convidar amigos</Link>
      <Link to="/parceiros" className="block border-t border-border py-4 font-bold text-primary">🤝 Parceiros e comissões</Link>
      <Link to="/voz" className="block block border-t border-border py-4 font-bold text-primary">🎙️ Cápsula da Minha Voz · antes e depois</Link>
      <div className="mt-8 rounded-2xl bg-secondary p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Inglês da trilha</p>
        <p className="mt-1 font-bold">🇺🇸 Inglês americano</p>
        <p className="text-sm text-muted-foreground">Áudios e expressões priorizam o inglês dos Estados Unidos.</p>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">O teu progresso fica neste aparelho e na tua conta na nuvem.</p>
      <button onClick={() => confirm("Apagar todo o progresso?") && update(() => ({ ...DEFAULT, locale: p.locale }))}
        className="mt-3 rounded-2xl border-2 border-destructive px-4 py-3 font-bold text-destructive">Recomeçar do zero</button>
    </Shell>
  );
}
