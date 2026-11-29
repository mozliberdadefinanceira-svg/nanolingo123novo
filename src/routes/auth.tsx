import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { REFERRAL_KEY, cleanCode } from "@/lib/referral";
import { supabase } from "@/integrations/supabase/client";
import { COUNTRIES, authPassword, countryOf, limitNationalPhone, maxPhoneDigits, phoneLogin } from "@/lib/account";
import { authFormSchema } from "@/lib/auth-validation";
import { activateLocalAccount } from "@/lib/local-account";
import { update } from "@/lib/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Cloud, Eye, EyeOff } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [
    { title: "Entrar ou criar conta — NanoLingo" },
    { name: "description", content: "Escolhe o teu país, cria a conta NanoLingo com celular ou e-mail e guarda o progresso na nuvem." },
    { property: "og:title", content: "Entrar ou criar conta — NanoLingo" },
    { property: "og:description", content: "Conta NanoLingo com celular ou e-mail; o progresso fica guardado e sincronizado na nuvem." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: AuthPage,
});

type Mode = "signup" | "login";
type Method = "phone" | "email";
type Stage = "country" | "details";

function CloudSyncNote() {
  return (
    <div className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-primary/5 px-3 py-2 text-center" role="status">
      <Cloud className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <p className="text-xs font-semibold text-muted-foreground">Progresso guardado e sincronizado na nuvem.</p>
    </div>
  );
}

function AuthPage() {
  const nav = useNavigate();
  const [mode, setMode] = useState<Mode>("signup");
  const [stage, setStage] = useState<Stage>("country");
  const [method, setMethod] = useState<Method>("phone");
  const [country, setCountry] = useState("MZ");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refCode, setRefCode] = useState("");
  useEffect(() => {
    const fromLink = cleanCode(new URLSearchParams(window.location.search).get("ref"));
    if (fromLink) localStorage.setItem(REFERRAL_KEY, fromLink);
    setRefCode(fromLink || cleanCode(localStorage.getItem(REFERRAL_KEY)));
  }, []);
  const c = countryOf(country);
  const phoneLimit = maxPhoneDigits(c);

  function chooseCountry(code: string) {
    setCountry(code);
    setContact("");
    setError("");
    setStage("details");
  }

  function switchMode() {
    setMode(mode === "signup" ? "login" : "signup");
    setStage("country");
    setContact("");
    setPassword("");
    setConfirmPw("");
    setError("");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const result = authFormSchema.safeParse({ mode, method, country, name, contact, password, confirmPw });
    if (!result.success) return setError(result.error.issues.map((issue) => issue.message).join(" "));
    if (!navigator.onLine) return setError("Precisas de internet ou dados móveis para entrar pela primeira vez.");
    const login = method === "phone" ? phoneLogin(contact, c.dial) : contact.trim().toLowerCase();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({ email: login, password: authPassword(password), options: { emailRedirectTo: window.location.origin, data: { name: name.trim(), country, contact_method: method, ...(refCode ? { ref: refCode } : {}) } } });
        if (err) return setError(/registered|exists/i.test(err.message) ? "Esta conta já existe. Toca em “Já tenho conta” para entrar." : "Não foi possível criar a conta. Tenta de novo.");
        if (!data.session) return setError("Conta criada. Toca em “Já tenho conta” para entrar.");
        localStorage.removeItem(REFERRAL_KEY);
        activateLocalAccount(data.session.user.id);
        update((p) => ({ ...p, locale: c.locale }));
      } else {
        const { data, error: err } = await supabase.auth.signInWithPassword({ email: login, password: authPassword(password) });
        if (err) return setError(method === "phone" ? "Número ou palavra-passe incorretos. Confirma também o país." : "E-mail ou palavra-passe incorretos.");
        if (data.user) activateLocalAccount(data.user.id);
      }
      await nav({ to: mode === "signup" ? "/boas-vindas" : "/", replace: true });
    } catch { setError("Não consegui ligar à tua conta. Verifica a internet e tenta novamente."); }
    finally { setBusy(false); }
  }

  const tab = (on: boolean) => `h-8 flex-1 rounded-lg text-xs font-bold ${on ? "bg-card text-primary shadow-sm" : "text-muted-foreground"}`;
  return (
    <main className="mx-auto flex h-dvh max-h-dvh max-w-md flex-col justify-center overflow-hidden bg-background px-4 py-3">
      <div className="mb-3 text-center">
        <p className="font-display text-3xl font-bold leading-none text-primary">NanoLingo</p>
        <p className="mt-1 text-xs font-semibold text-muted-foreground">A tua voz. O teu inglês. O teu progresso.</p>
      </div>
      {refCode && mode === "signup" && <p role="status" className="mb-3 rounded-xl bg-secondary px-3 py-2 text-center text-xs font-semibold text-secondary-foreground">🎁 Convite de um amigo · {refCode}</p>}
      {stage === "country" ? (
        <section aria-labelledby="country-title" className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <p className="mb-1 text-center text-[11px] font-bold uppercase tracking-widest text-primary">Primeiro passo</p>
          <h1 id="country-title" className="text-center font-display text-2xl font-bold">Escolha o seu país</h1>
          <p className="mb-4 mt-1 text-center text-xs text-muted-foreground">Personalizamos o português e o indicativo.</p>
          <div className="grid grid-cols-2 gap-2.5">
            {COUNTRIES.map((k) => (
              <button
                key={k.code}
                type="button"
                aria-label={`Escolher ${k.name}`}
                onClick={() => chooseCountry(k.code)}
                className="group flex min-h-16 flex-col items-center justify-center rounded-xl border border-border bg-background px-2 py-1.5 text-center transition-all hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="text-xl transition-transform group-hover:scale-110" aria-hidden="true">{k.flag}</span>
                <span className="mt-0.5 text-xs font-bold leading-tight">{k.name}</span>
                <span className="mt-0.5 text-[11px] font-semibold text-muted-foreground">+{k.dial}</span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <>
          <div className="mb-2 flex items-center justify-between gap-2">
            <button type="button" onClick={() => { setStage("country"); setError(""); }} className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-primary hover:bg-primary/5">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Mudar país
            </button>
            <p className="flex items-center gap-1.5 rounded-lg bg-secondary px-2.5 py-1.5 text-xs font-bold text-secondary-foreground"><span aria-hidden="true">{c.flag}</span>{c.name} <span className="font-semibold text-muted-foreground">+{c.dial}</span></p>
          </div>
          <h1 className="mb-2 text-center font-display text-xl font-bold leading-tight">{mode === "signup" ? "Cria a tua conta" : "Bem-vindo de volta!"}</h1>
          <form onSubmit={submit} noValidate className="space-y-1.5 rounded-2xl border border-border bg-card p-2.5 shadow-sm">
            {mode === "signup" && (
              <div className="space-y-1"><Label htmlFor="name" className="text-xs">O teu nome</Label><Input id="name" required maxLength={80} autoComplete="name" autoFocus value={name} onChange={(e) => setName(e.target.value)} className="h-9" /></div>
            )}
            <div className="flex gap-1 rounded-xl bg-muted p-1" role="group" aria-label="Entrar com">
              <button type="button" className={tab(method === "phone")} aria-pressed={method === "phone"} onClick={() => { setMethod("phone"); setContact(""); setError(""); }}>📱 Celular</button>
              <button type="button" className={tab(method === "email")} aria-pressed={method === "email"} onClick={() => { setMethod("email"); setContact(""); setError(""); }}>✉️ E-mail</button>
            </div>
            {method === "phone" ? (
              <div className="space-y-1">
                <Label htmlFor="contact" className="text-xs">Número de celular</Label>
                <div className="flex items-center gap-2">
                  <span className="flex h-9 shrink-0 items-center gap-1 rounded-md border border-input bg-muted px-2 text-xs font-bold" aria-label={`${c.name}, indicativo mais ${c.dial}`}><span aria-hidden="true">{c.flag}</span> +{c.dial}</span>
                  <Input
                    id="contact"
                    required
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="tel-national"
                    maxLength={phoneLimit}
                    aria-describedby="phone-help"
                    value={contact}
                    onChange={(e) => setContact(limitNationalPhone(e.target.value, c))}
                    onPaste={(e) => { e.preventDefault(); setContact(limitNationalPhone(e.clipboardData.getData("text"), c)); }}
                    className="h-9 min-w-0"
                  />
                </div>
                <p id="phone-help" className="text-[11px] font-semibold text-muted-foreground">{c.phoneLengths.join(" ou ")} dígitos, sem o +{c.dial} · {contact.length}/{phoneLimit}</p>
              </div>
            ) : (
              <div className="space-y-1"><Label htmlFor="contact" className="text-xs">E-mail</Label><Input id="contact" required maxLength={255} type="email" autoComplete="email" value={contact} onChange={(e) => setContact(e.target.value)} className="h-9" /></div>
            )}
            <div className="space-y-1"><Label htmlFor="password" className="text-xs">Palavra-passe</Label>
              <div className="relative"><Input id="password" required type={showPw ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="h-9 pr-10" />
                <button type="button" onClick={() => setShowPw(!showPw)} aria-label={showPw ? "Ocultar palavra-passe" : "Mostrar palavra-passe"} className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground">{showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
            {mode === "signup" && (
              <div className="space-y-1"><Label htmlFor="confirm" className="text-xs">Confirmar palavra-passe</Label><Input id="confirm" required type={showPw ? "text" : "password"} autoComplete="new-password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} className="h-9" />
                {confirmPw && confirmPw !== password && <p className="text-[11px] font-semibold text-destructive">Ainda não são iguais.</p>}</div>
            )}
            {error && <p role="alert" className="line-clamp-2 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-[11px] font-semibold leading-tight text-destructive">{error}</p>}
            <Button type="submit" disabled={busy} className="h-10 w-full text-sm font-bold">{busy ? "Um momento…" : mode === "signup" ? "Criar conta" : "Entrar"}</Button>
          </form>
        </>
      )}
      {!error && !(refCode && mode === "signup") && !(confirmPw && confirmPw !== password) && <CloudSyncNote />}
      <button type="button" onClick={switchMode} className="mt-2 h-7 shrink-0 text-center text-xs font-bold text-primary">
        {mode === "signup" ? "Já tenho conta · Entrar" : "Ainda não tenho conta · Criar conta"}
      </button>
    </main>
  );
}
