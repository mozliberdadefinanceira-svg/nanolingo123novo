import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Copy, Share2, Users } from "lucide-react";
import { Shell } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { displayContact, inviteLink } from "@/lib/referral";

export const Route = createFileRoute("/_authenticated/convidar")({
  head: () => ({ meta: [
    { title: "Convidar amigos — NanoLingo" },
    { name: "description", content: "Partilha o NanoLingo com o teu código e acompanha quem entrou com o teu convite." },
    { property: "og:title", content: "Convidar amigos — NanoLingo" },
    { property: "og:description", content: "O teu código, o teu link de partilha e a lista de quem convidaste." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Invite,
});

type Invitee = { name: string; contact: string | null; contact_method: string; joined_at: string; active: boolean };

function Invite() {
  const [code, setCode] = useState<string | null>(null);
  const [people, setPeople] = useState<Invitee[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const id = auth.user?.id;
      if (!id) return;
      const [{ data: profile, error: e1 }, { data: list, error: e2 }] = await Promise.all([
        supabase.from("profiles").select("referral_code").eq("id", id).maybeSingle(),
        supabase.rpc("my_referrals"),
      ]);
      if (e1 || e2) setError("Não consegui carregar os teus convites. Verifica a internet.");
      setCode(profile?.referral_code ?? null);
      setPeople((list as Invitee[] | null) ?? []);
    })();
  }, []);
  const link = code && typeof window !== "undefined" ? inviteLink(window.location.origin, code) : "";
  const message = `Estou a aprender inglês com a minha voz no NanoLingo! Entra com o meu link: ${link}`;
  async function copy() { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }
  async function share() {
    if (navigator.share) { try { await navigator.share({ title: "NanoLingo", text: message, url: link }); } catch { /* cancelled */ } }
    else window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank");
  }
  return (
    <Shell>
      <h1 className="font-display text-3xl font-bold">Convidar amigos</h1>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      <section className="mt-5 rounded-3xl border-2 border-primary/25 bg-card p-5 shadow-[var(--shadow-pop)]">
        <p className="text-xs font-extrabold uppercase tracking-widest text-muted-foreground">O teu código</p>
        <p className="mt-1 font-display text-4xl font-bold tracking-widest text-primary">{code ?? "…"}</p>
        <p className="mt-3 break-all rounded-2xl bg-muted px-3 py-2 text-sm">{link || "A preparar o link…"}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="secondary" disabled={!link} onClick={copy}><Copy />{copied ? "Copiado!" : "Copiar link"}</Button>
          <Button disabled={!link} onClick={share}><Share2 />Partilhar</Button>
        </div>
      </section>
      <h2 className="mt-6 flex items-center gap-2 font-display text-xl font-bold"><Users className="h-5 w-5" />Quem convidaste {people ? `(${people.length})` : ""}</h2>
      {people === null ? <p className="mt-2 text-sm text-muted-foreground">A carregar…</p> : people.length === 0 ? (
        <p className="mt-2 rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">Ainda ninguém entrou com o teu link. Partilha-o com um amigo!</p>
      ) : (
        <ul className="mt-2 grid gap-2">
          {people.map((person, k) => (
            <li key={k} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{person.name || "Sem nome"}</p>
                <p className="truncate text-xs text-muted-foreground">{displayContact(person.contact, person.contact_method)} · {new Date(person.joined_at).toLocaleDateString("pt-PT")}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${person.active ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"}`}>{person.active ? "A treinar" : "Registado"}</span>
            </li>
          ))}
        </ul>
      )}
    </Shell>
  );
}
