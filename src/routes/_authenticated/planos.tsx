import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { zodValidator } from "@tanstack/zod-adapter";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Check, Copy, Upload } from "lucide-react";
import { Shell } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { getCheckout, submitPaymentRequest } from "@/lib/plans.functions";
import { asPlan, countryForMethod, daysLeft, maskPixCode, METHODS, paymentSupportLink, PLAN_LABEL, purchasablePlans, type Method } from "@/lib/plans";
import { PaymentLogo } from "@/components/PaymentLogos";

export const checkoutQuery = queryOptions({ queryKey: ["checkout"], queryFn: () => getCheckout(), staleTime: 0 });
export const Route = createFileRoute("/_authenticated/planos")({
  validateSearch: zodValidator(z.object({ plan: z.enum(["basic", "advanced"]).optional(), step: z.enum(["method", "pay", "proof"]).optional(), method: z.enum(["mpesa", "emola", "pix"]).optional() })),
  head: () => ({ meta: [
    { title: "Planos e pagamento — NanoLingo" },
    { name: "description", content: "Assina o Plano Básico ou Avançado do NanoLingo com M-Pesa, e-Mola, banco ou Pix." },
    { property: "og:title", content: "Planos e pagamento — NanoLingo" },
    { property: "og:description", content: "Escolhe o teu plano NanoLingo e envia o comprovativo." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(checkoutQuery),
  pendingComponent: () => <Shell><p role="status" className="p-8 text-center text-muted-foreground">A carregar planos…</p></Shell>,
  errorComponent: ({ error }) => <Shell><p role="alert" className="p-8 text-center">{error instanceof Error ? error.message : "Não foi possível abrir os planos."}</p></Shell>,
  component: Checkout,
});

const BENEFITS: Record<"basic" | "advanced", string[]> = {
  basic: ["Ideal para começar a falar inglês", "Desbloqueia os temas 1.5 até 4.2 (\"O fim de semana\")", "Aulas com voz, pronúncia e revisão", "Validade de 3 meses"],
  advanced: ["Acesso total: do tema 4.3 até ao Nível 10", "Inclui tudo do Básico — não precisas pagar o Básico antes", "Diálogos, exames e todas as classes", "Validade de 3 meses"],
};
const STATUS: Record<string, string> = { pending: "Em análise", approved: "Aprovado", rejected: "Recusado" };
type Paid = "basic" | "advanced"; type PayMethod = "mpesa" | "emola" | "pix";

function SignedImage({ path, alt, className = "max-h-56 rounded-lg border border-border object-contain" }: { path: string; alt: string; className?: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => { if (path) void supabase.storage.from("payment-images").createSignedUrl(path, 3600).then(r => setUrl(r.data?.signedUrl ?? "")); }, [path]);
  return url ? <img src={url} alt={alt} className={className} /> : null;
}
function Row({ label, value, shown }: { label: string; value: string; shown?: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return <div className="flex items-center justify-between gap-2 border-b border-border py-3 last:border-0">
    <div className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p className="break-all font-mono font-bold">{shown ?? value}</p></div>
    <Button size="sm" variant={copied ? "default" : "outline"} aria-label={`Copiar ${label}`} onClick={() => { void navigator.clipboard?.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <><Check />Copiado</> : <><Copy />Copiar</>}</Button>
  </div>;
}

function Checkout() {
  const { data } = useSuspenseQuery(checkoutQuery);
  const search = Route.useSearch(), navigate = useNavigate({ from: Route.fullPath }), client = useQueryClient();
  const options = purchasablePlans(data.plan), s = data.settings;
  const plan = search.plan && options.includes(search.plan) ? search.plan : undefined;
  const method = search.method;
  const step = plan ? (search.step === "pay" || search.step === "proof") && method ? search.step : "method" : undefined;
  const go = (next: { plan?: Paid | undefined; step?: "method" | "pay" | "proof" | undefined; method?: PayMethod | undefined }) => void navigate({ search: next });
  const submit = useServerFn(submitPaymentRequest);
  const [reference, setReference] = useState(""), [file, setFile] = useState<File | null>(null), [err, setErr] = useState(""), [sent, setSent] = useState(false);
  const pending = data.requests.find(r => r.status === "pending");
  const mt = (p: Paid) => s.mz[p] ? `${s.mz[p]} MT` : "—";
  const brl = (p: Paid) => s.br[p] ? `R$ ${s.br[p]}` : "—";
  const amountFor = (p: Paid, m: PayMethod) => countryForMethod(m) === "BR" ? brl(p) : mt(p);

  const send = useMutation({
    mutationFn: async () => {
      if (!plan || !method) return;
      let proofPath = "";
      if (file) {
        const { data: u } = await supabase.auth.getUser();
        if (!u.user) throw new Error("Sessão expirada.");
        proofPath = `${u.user.id}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
        const up = await supabase.storage.from("payment-proofs").upload(proofPath, file, { contentType: file.type });
        if (up.error) throw new Error("Não foi possível enviar o comprovativo (máx. 10 MB, imagem ou PDF).");
      }
      await submit({ data: { plan, country: countryForMethod(method), method, reference, proofPath } });
    },
    onSuccess: async () => { setSent(true); setErr(""); setReference(""); setFile(null); go({}); await Promise.all([client.invalidateQueries({ queryKey: ["checkout"] }), client.invalidateQueries({ queryKey: ["my-plan"] }), client.invalidateQueries({ queryKey: ["payment-status"] })]); },
    onError: (e) => setErr(e instanceof Error ? e.message : "Erro ao enviar."),
  });

  const back = step === "proof" ? () => go({ plan, step: "pay", ...(method ? { method } : {}) }) : step === "pay" ? () => go({ plan, step: "method" }) : step === "method" ? () => go({}) : undefined;

  return <Shell>
    {back ? <Button variant="ghost" onClick={back} className="mb-4 px-0 text-muted-foreground"><ArrowLeft />Voltar</Button>
      : <Link to="/" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground"><ArrowLeft className="size-4" />Voltar</Link>}

    {!step && <>
      <h1 className="font-display text-3xl font-bold">Planos NanoLingo</h1>
      <p className="mt-1 text-muted-foreground">O teu plano: <b className="text-foreground">{PLAN_LABEL[data.plan]}</b></p>
      {data.expiresAt && data.plan !== "free" && <p className="mt-2 rounded-xl bg-secondary p-3 text-sm">📅 Válido até <b>{new Date(data.expiresAt).toLocaleDateString("pt-PT")}</b> · faltam {daysLeft(data.expiresAt, new Date())} dias.</p>}
      {sent && <p role="status" className="mt-4 rounded-lg bg-secondary p-4 font-semibold">✅ Comprovativo enviado! Recebeste acesso temporário enquanto o administrador analisa o pagamento.</p>}
      {pending && <p className="mt-4 rounded-xl bg-secondary p-4 text-sm">⏳ O Plano {PLAN_LABEL[asPlan(pending.plan)]} está liberado temporariamente enquanto o comprovativo é analisado.</p>}
      {pending && <Button asChild className="mt-3"><Link to="/">Continuar a aprender</Link></Button>}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {(["basic", "advanced"] as const).map(p => { const can = options.includes(p) && !pending; return <article key={p} className={`flex flex-col rounded-2xl border-2 p-5 ${p === "advanced" ? "border-primary bg-primary/5" : "border-border bg-card"}`}>
          <div className="flex items-start justify-between gap-2"><h2 className="font-display text-2xl font-bold">Plano {PLAN_LABEL[p]}</h2>{p === "advanced" && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">Acesso total</span>}</div>
          <p className="mt-2 font-display text-2xl font-bold text-primary">🇲🇿 {mt(p)} <span className="text-muted-foreground">·</span> 🇧🇷 {brl(p)}</p>
          <ul className="mt-3 flex-1 space-y-1.5 text-sm">{BENEFITS[p].map(b => <li key={b} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" />{b}</li>)}</ul>
          <Button size="lg" className="mt-5" disabled={!can} onClick={() => { setSent(false); go({ plan: p, step: "method" }); }}>{options.includes(p) ? "Fazer pagamento" : "Plano já ativo"}</Button>
        </article>; })}
      </div>
    </>}

    {step === "method" && plan && <section>
      <p className="text-sm font-semibold text-primary">Plano {PLAN_LABEL[plan]}</p>
      <h1 className="font-display text-3xl font-bold">Escolha o seu método de pagamento</h1>
      <div className="mt-6 grid gap-3">
        {(["emola", "mpesa", "pix"] as const).map(m => <Button key={m} variant="outline" className="h-auto justify-start gap-4 rounded-2xl border-2 p-4 text-left [&_svg]:size-12" onClick={() => go({ plan, step: "pay", method: m })}>
          {m !== "pix" && s.mz[m].icon ? <SignedImage path={s.mz[m].icon} alt={METHODS[m]} className="size-12 rounded-xl object-contain" /> : <PaymentLogo method={m} />}
          <span><span className="block font-display text-xl font-bold">{METHODS[m]}</span><span className="text-sm text-muted-foreground">{m === "pix" ? "Brasil" : "Moçambique"} · {amountFor(plan, m)}</span></span>
        </Button>)}
      </div>
    </section>}

    {step === "pay" && plan && method && <section>
      <div className="flex items-center gap-3"><PaymentLogo method={method} /><div><p className="text-sm font-semibold text-primary">Plano {PLAN_LABEL[plan]}</p><h1 className="font-display text-2xl font-bold">Pagar com {METHODS[method]}</h1></div></div>
      <div className="mt-5 rounded-2xl border border-border bg-card p-5">
        <Row label="Valor a pagar" value={amountFor(plan, method)} />
        {method === "pix" ? <>
          <div className="my-3 flex justify-center"><SignedImage path={plan === "basic" ? s.br.qrBasic : s.br.qrAdvanced} alt="QR Code Pix" /></div>
          {(() => { const code = plan === "basic" ? s.br.pixBasic : s.br.pixAdvanced; return <Row label="Pix copia e cola" value={code} shown={maskPixCode(code)} />; })()}
          <Row label="Nome do titular" value={s.br.holder} />
          <p className="mt-3 text-sm text-muted-foreground">Lê o QR Code ou cola o código Pix no app do teu banco e confirma o valor.</p>
        </> : <>
          <Row label={`Número ${METHODS[method]}`} value={s.mz[method].number} />
          <Row label="Nome do titular" value={s.mz[method].holder} />
          <p className="mt-3 text-sm text-muted-foreground">Envia o valor por {METHODS[method]} para o número acima e guarda a mensagem de confirmação.</p>
        </>}
      </div>
      <Button size="lg" className="mt-5 w-full text-lg" onClick={() => go({ plan, step: "proof", method })}>Fiz pagamento</Button>
    </section>}

    {step === "proof" && plan && method && <section>
      <h1 className="font-display text-3xl font-bold">Enviar comprovativo</h1>
      <p className="mt-1 text-muted-foreground">Plano {PLAN_LABEL[plan]} · {METHODS[method]} · {amountFor(plan, method)}</p>
      <div className="mt-5 grid gap-4 rounded-2xl border border-border bg-card p-5">
        <label className="grid gap-1 text-sm font-semibold">Colar o código da mensagem (SMS) da transação
          <Textarea value={reference} maxLength={200} onChange={e => setReference(e.target.value)} placeholder="Ex.: Confirmado 8KF2X9… ou ID da transação" className="font-normal" /></label>
        <p className="text-center text-xs font-bold uppercase text-muted-foreground">ou</p>
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input px-3 py-6 text-sm font-semibold"><Upload className="size-5" />{file ? file.name : "Anexar foto, print ou PDF"}<input type="file" accept="image/*,application/pdf" className="sr-only" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
        {err && <p role="alert" className="text-sm font-semibold text-destructive">{err}</p>}
        <Button size="lg" disabled={send.isPending || (!reference.trim() && !file)} onClick={() => send.mutate()}>{send.isPending ? "A enviar…" : "Enviar para análise"}</Button>
      </div>
    </section>}

    {!step && data.requests.length > 0 && <section className="mt-8"><h2 className="mb-2 font-bold">Os teus pedidos</h2>
      {data.requests.map(r => <div key={r.id} className="border-b border-border py-3 text-sm">
        <p className="flex flex-wrap justify-between gap-2"><span>Plano {PLAN_LABEL[asPlan(r.plan)]} · {METHODS[r.method as Method]}</span><span className="font-semibold">{STATUS[r.status] ?? r.status}</span></p>
        {r.status === "rejected" && <><p className="mt-2 break-words text-destructive">Motivo: {r.rejection_reason || "Contacta o suporte."}</p><Button asChild variant="link" className="mt-1 h-auto whitespace-normal px-0"><a href={paymentSupportLink(r.id, r.rejection_reason)} target="_blank" rel="noopener noreferrer">Contactar suporte pelo WhatsApp</a></Button></>}
      </div>)}
    </section>}
  </Shell>;
}
