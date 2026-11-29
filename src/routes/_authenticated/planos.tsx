import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { zodValidator } from "@tanstack/zod-adapter";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Check, Copy, Upload } from "lucide-react";
import { Shell } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { getCheckout, submitPaymentRequest } from "@/lib/plans.functions";
import { asPlan, daysLeft, METHODS, methodsFor, paymentSupportLink, PLAN_LABEL, purchasablePlans, type Method } from "@/lib/plans";

export const checkoutQuery = queryOptions({ queryKey: ["checkout"], queryFn: () => getCheckout(), staleTime: 0 });
export const Route = createFileRoute("/_authenticated/planos")({
  validateSearch: zodValidator(z.object({ plan: z.enum(["basic", "advanced"]).optional() })),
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

const BENEFITS = { basic: "Temas 1.5 até 4.2 (\"O fim de semana\")", advanced: "Tudo, do tema 4.3 até ao Nível 10" };
const STATUS: Record<string, string> = { pending: "Em análise", approved: "Aprovado", rejected: "Recusado" };

function SignedImage({ path, alt }: { path: string; alt: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => { if (path) void supabase.storage.from("payment-images").createSignedUrl(path, 3600).then(r => setUrl(r.data?.signedUrl ?? "")); }, [path]);
  return url ? <img src={url} alt={alt} className="max-h-56 rounded-lg border border-border object-contain" /> : null;
}
function Row({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return <div className="flex items-center justify-between gap-2 border-b border-border py-2 last:border-0">
    <div className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p className="break-all font-bold">{value}</p></div>
    <Button size="sm" variant="outline" aria-label={`Copiar ${label}`} onClick={() => { void navigator.clipboard?.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check /> : <Copy />}</Button>
  </div>;
}

function Checkout() {
  const { data } = useSuspenseQuery(checkoutQuery);
  const search = Route.useSearch(), client = useQueryClient();
  const options = purchasablePlans(data.plan);
  const [selectedPlan, setPlan] = useState(search.plan && options.includes(search.plan) ? search.plan : options[0]);
  const plan = selectedPlan && options.includes(selectedPlan) ? selectedPlan : options[0];
  const submit = useServerFn(submitPaymentRequest);
  const country = data.country, s = data.settings;
  const [method, setMethod] = useState<Method>(country === "BR" ? "pix" : "mpesa");
  const [reference, setReference] = useState(""), [file, setFile] = useState<File | null>(null), [err, setErr] = useState(""), [sent, setSent] = useState(false);
  const pending = data.requests.find(r => r.status === "pending");
  const price = (p: "basic" | "advanced") => { const v = country === "BR" ? s.br[p] : s.mz[p]; return v ? (country === "BR" ? `R$ ${v}` : `${v} MT`) : "Preço a definir"; };

  const send = useMutation({
    mutationFn: async () => {
      if (!plan) return;
      let proofPath = "";
      if (file) {
        const { data: u } = await supabase.auth.getUser();
        if (!u.user) throw new Error("Sessão expirada.");
        proofPath = `${u.user.id}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
        const up = await supabase.storage.from("payment-proofs").upload(proofPath, file, { contentType: file.type });
        if (up.error) throw new Error("Não foi possível enviar o comprovativo (máx. 10 MB, imagem ou PDF).");
      }
      await submit({ data: { plan, country, method, reference, proofPath } });
    },
    onSuccess: async () => { setSent(true); setErr(""); setReference(""); setFile(null); await Promise.all([client.invalidateQueries({ queryKey: ["checkout"] }), client.invalidateQueries({ queryKey: ["my-plan"] }), client.invalidateQueries({ queryKey: ["payment-status"] })]); },
    onError: (e) => setErr(e instanceof Error ? e.message : "Erro ao enviar."),
  });

  return <Shell>
    <Link to="/" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground"><ArrowLeft className="size-4" />Voltar</Link>
    <h1 className="font-display text-3xl font-bold">Planos NanoLingo</h1>
    <p className="mt-1 text-muted-foreground">O teu plano: <b className="text-foreground">{PLAN_LABEL[data.plan]}</b> · {country === "BR" ? "🇧🇷 Brasil" : "🇲🇿 Moçambique"}</p>
    {data.expiresAt && data.plan !== "free" && <p className="mt-2 rounded-xl bg-secondary p-3 text-sm">📅 Válido até <b>{new Date(data.expiresAt).toLocaleDateString("pt-PT")}</b> · faltam {daysLeft(data.expiresAt, new Date())} dias. Depois volta ao Grátis e podes renovar.</p>}

    {sent && <p role="status" className="mt-4 rounded-lg bg-secondary p-4 font-semibold">✅ Comprovativo enviado! Recebeste acesso temporário enquanto o administrador analisa o pagamento.</p>}
    {pending && <Button asChild className="mt-3"><Link to="/">Continuar a aprender</Link></Button>}

    {!plan ? <p className="mt-6 rounded-2xl bg-secondary p-5 font-semibold">{pending ? "⏳ Plano Avançado temporário: acesso liberado até ao Nível 10 durante a análise." : "🎉 Já tens o Plano Avançado: tudo está liberado até ao Nível 10."}</p> : <>
      <div className="mt-6 grid gap-3">
        {options.map(p => <Button variant="outline" key={p} onClick={() => { setPlan(p); setSent(false); }} className={`h-auto flex-col items-stretch whitespace-normal rounded-2xl border-2 p-4 text-left ${plan === p ? "border-primary bg-secondary" : "border-border bg-card"}`}>
          <p className="flex justify-between font-display text-xl font-bold"><span>{data.plan === "basic" ? "Upgrade " : "Plano "}{PLAN_LABEL[p]}</span><span>{price(p)}</span></p>
          <p className="text-sm text-muted-foreground">{BENEFITS[p]}</p>
        </Button>)}
      </div>

      {pending && <p className="mt-4 rounded-xl bg-secondary p-4 text-sm">⏳ O Plano {PLAN_LABEL[asPlan(pending.plan)]} está liberado temporariamente. Aguarda a análise antes de enviar outro comprovativo.</p>}

      {!pending && <section className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-xl font-bold">Como pagar</h2>
        {country === "MZ" && <div className="mt-3 flex flex-wrap gap-2">{methodsFor("MZ").map(m => <Button key={m} variant={method === m ? "default" : "outline"} onClick={() => setMethod(m)}>{METHODS[m]}</Button>)}</div>}
        <div className="mt-4">
          {country === "MZ" && (method === "mpesa" || method === "emola") && <>
            <div className="mb-3"><SignedImage path={s.mz[method].icon} alt={METHODS[method]} /></div>
            <Row label="Número para transferência" value={s.mz[method].number} /><Row label="Nome do titular" value={s.mz[method].holder} />
            <p className="mt-3 text-sm text-muted-foreground">Envia {price(plan)} por {METHODS[method]} para o número acima. Depois escreve o código da transação da mensagem de confirmação ou anexa a captura de ecrã.</p>
          </>}
          {country === "MZ" && method === "bank" && <>
            <Row label="Banco" value={s.mz.bank.bank} /><Row label="Número da conta" value={s.mz.bank.account} /><Row label="NIB" value={s.mz.bank.nib} /><Row label="Nome do titular" value={s.mz.bank.holder} />
            <p className="mt-3 text-sm text-muted-foreground">Faz a transferência de {price(plan)} e anexa o comprovativo ou indica o número da operação.</p>
          </>}
          {country === "BR" && <>
            <div className="mb-3"><SignedImage path={plan === "basic" ? s.br.qrBasic : s.br.qrAdvanced} alt="QR Code Pix" /></div>
            <Row label="Pix copia e cola" value={plan === "basic" ? s.br.pixBasic : s.br.pixAdvanced} /><Row label="Nome do titular" value={s.br.holder} />
            <p className="mt-3 text-sm text-muted-foreground">Paga {price(plan)} com o QR Code ou o código Pix. Depois anexa o comprovativo ou indica o ID da transação.</p>
          </>}
        </div>
        <div className="mt-5 grid gap-3">
          <label className="grid gap-1 text-sm font-semibold">Número / código da transação<Input value={reference} maxLength={200} onChange={e => setReference(e.target.value)} placeholder="Ex.: 8KF2X9..." className="font-normal" /></label>
          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-input px-3 py-2 text-sm"><Upload className="size-4" />{file ? file.name : "Anexar comprovativo (imagem ou PDF)"}<input type="file" accept="image/*,application/pdf" className="sr-only" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
          {err && <p role="alert" className="text-sm font-semibold text-destructive">{err}</p>}
          <Button size="lg" disabled={send.isPending || (!reference.trim() && !file)} onClick={() => send.mutate()}>{send.isPending ? "A enviar…" : "Enviar comprovativo"}</Button>
        </div>
      </section>}
    </>}

    {data.requests.length > 0 && <section className="mt-6"><h2 className="mb-2 font-bold">Os teus pedidos</h2>
      {data.requests.map(r => <div key={r.id} className="border-b border-border py-3 text-sm">
        <p className="flex flex-wrap justify-between gap-2"><span>Plano {PLAN_LABEL[asPlan(r.plan)]} · {METHODS[r.method as Method]}</span><span className="font-semibold">{STATUS[r.status] ?? r.status}</span></p>
        {r.status === "rejected" && <><p className="mt-2 break-words text-destructive">Motivo: {r.rejection_reason || "Contacta o suporte."}</p><Button asChild variant="link" className="mt-1 h-auto whitespace-normal px-0"><a href={paymentSupportLink(r.id, r.rejection_reason)} target="_blank" rel="noopener noreferrer">Contactar suporte pelo WhatsApp</a></Button></>}
      </div>)}
    </section>}
  </Shell>;
}
