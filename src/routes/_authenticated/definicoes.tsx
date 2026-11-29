import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { countryOf } from "@/lib/account";
import { flushAndForget } from "@/lib/cloud-sync";
import { Shell } from "@/components/Shell";
import { MicCheck } from "@/components/MicCheck";
import { T, LEVELS, gradeName, topicLabel, type Locale } from "@/lib/content";
import { studentClass } from "@/lib/admin";
import { useProgress, update } from "@/lib/progress";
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

function Account({ part }: { part: "profile" | "exit" }) {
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
  if (part === "exit") return (
    <section className="mt-10 border-t border-border pt-6">
      <Button variant="outline" disabled={leaving} onClick={() => void signOut()} className="w-full font-bold text-destructive">{leaving ? "A guardar e sair…" : "Sair da conta"}</Button>
      {exitError && <p role="alert" className="mt-2 text-sm text-destructive">{exitError}</p>}
    </section>
  );
  return (
    <section className="mb-6 flex items-center gap-4 rounded-2xl border-2 border-border bg-card p-4">
      <span className="grid size-14 shrink-0 place-items-center rounded-full bg-primary font-display text-2xl font-bold text-primary-foreground">{(me?.name || "?").trim().charAt(0).toUpperCase()}</span>
      <div className="min-w-0">
        <p className="truncate font-display text-xl font-bold">{me?.name || "…"}</p>
        <p className="break-all text-sm text-muted-foreground">{me?.contact}</p>
        <p className="text-xs text-muted-foreground">{c ? `${c.flag} ${c.name} · ☁️ progresso guardado na nuvem` : ""}</p>
      </div>
    </section>
  );
}

function Classes() {
  const p = useProgress();
  const current = studentClass({ examsPassed: p.examsPassed ?? [], topicsDone: p.topicsDone ?? [] });
  const level = LEVELS.find(l => l.n === current);
  const topic = level?.topics.find(t => !(p.topicsDone ?? []).includes(t.id)) ?? level?.topics.at(-1);
  return (
    <section className="mb-8">
      <h2 className="mb-2 font-bold">As classes</h2>
      <div className="mb-3 rounded-2xl border-2 border-primary bg-primary/10 p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-primary">Estás aqui</p>
        <p className="font-display text-lg font-bold">{gradeName(current, p.locale)} · {level?.title}</p>
        {topic && <p className="text-sm text-muted-foreground">{topic.emoji} {topicLabel(topic)}</p>}
      </div>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">{LEVELS.map(l => {
        const done = (p.examsPassed ?? []).includes(l.n), on = l.n === current;
        return <li key={l.n} className={`rounded-xl border p-2 text-center text-xs ${on ? "border-primary bg-primary/10 font-bold" : done ? "border-border bg-secondary" : "border-border bg-card text-muted-foreground"}`}>
          <p className="font-bold">{done ? "✅ " : on ? "📍 " : "🔒 "}{gradeName(l.n, p.locale)}</p><p className="truncate">{l.title}</p>
        </li>;
      })}</ol>
    </section>
  );
}

function Settings() {
  const p = useProgress();
  return (
    <Shell>
      <h1 className="mb-6 font-display text-3xl font-bold">Definições</h1>
      <Account part="profile" />
      <Classes />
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
      <Link to="/voz" className="block block border-t border-border py-4 font-bold text-primary">🎙️ Cápsula da Minha Voz · antes e depois</Link>
      <div className="mt-8 rounded-2xl bg-secondary p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Inglês da trilha</p>
        <p className="mt-1 font-bold">🇺🇸 Inglês americano</p>
        <p className="text-sm text-muted-foreground">Áudios e expressões priorizam o inglês dos Estados Unidos.</p>
      </div>
      <Account part="exit" />
    </Shell>
  );
}
