import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, CreditCard, ImageUp, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { getPaymentSettings, savePaymentSettings } from "@/lib/payments.functions";
import type { PaymentSettings } from "@/lib/payments";

const paymentsQuery = queryOptions({ queryKey: ["admin-payments"], queryFn: () => getPaymentSettings(), retry: false });
export const Route = createFileRoute("/_authenticated/administracao_/pagamentos")({
  head: () => ({ meta: [
    { title: "Pagamentos e planos — NanoLingo" },
    { name: "description", content: "Configuração de preços, M-Pesa, e-Mola, banco e Pix do NanoLingo." },
    { property: "og:title", content: "Pagamentos e planos — NanoLingo" },
    { property: "og:description", content: "Painel de configuração de pagamentos do NanoLingo." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex, nofollow" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(paymentsQuery),
  pendingComponent: () => <div role="status" className="p-8 text-center text-muted-foreground">A carregar pagamentos…</div>,
  errorComponent: ({ error }) => <main className="p-8 text-center"><p role="alert">{error instanceof Error ? error.message : "Não foi possível abrir."}</p><Button variant="outline" asChild className="mt-4"><Link to="/administracao"><ArrowLeft />Voltar</Link></Button></main>,
  component: PaymentsPanel,
});

function Field({ label, value, onChange, placeholder, area }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; area?: boolean }) {
  return <label className="grid gap-1 text-sm font-semibold">{label}{area
    ? <textarea className="min-h-20 rounded-md border border-input bg-background px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-ring" value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
    : <Input value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} className="font-normal" />}</label>;
}
function ImageField({ label, path, onChange }: { label: string; path: string; onChange: (p: string) => void }) {
  const [url, setUrl] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { if (!path) { setUrl(""); return; } void supabase.storage.from("payment-images").createSignedUrl(path, 3600).then(r => setUrl(r.data?.signedUrl ?? "")); }, [path]);
  const upload = async (file: File) => {
    setBusy(true); setErr("");
    const name = `${crypto.randomUUID()}.${file.name.split(".").pop() || "png"}`;
    const { error } = await supabase.storage.from("payment-images").upload(name, file, { contentType: file.type });
    setBusy(false);
    if (error) setErr("Não foi possível enviar a imagem."); else onChange(name);
  };
  return <div className="grid gap-1 text-sm font-semibold">{label}<div className="flex items-center gap-3">
    <span className="flex size-16 items-center justify-center overflow-hidden rounded-md border border-border bg-muted">{url ? <img src={url} alt={label} className="size-full object-contain" /> : <ImageUp className="size-6 text-muted-foreground" />}</span>
    <label className="cursor-pointer rounded-md border border-input px-3 py-2 font-normal hover:bg-muted">{busy ? "A enviar…" : path ? "Trocar imagem" : "Carregar imagem"}<input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={e => { const f = e.target.files?.[0]; if (f) void upload(f); }} /></label>
    {path && <Button variant="ghost" size="sm" onClick={() => onChange("")}>Remover</Button>}
  </div>{err && <span role="alert" className="text-destructive">{err}</span>}</div>;
}
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="rounded-lg border border-border bg-card p-5"><h3 className="mb-4 font-display text-lg font-bold">{title}</h3><div className="grid gap-4 sm:grid-cols-2">{children}</div></section>;
}

function PaymentsPanel() {
  const { data } = useSuspenseQuery(paymentsQuery);
  const client = useQueryClient();
  const [s, setS] = useState<PaymentSettings>(data.settings);
  const [notice, setNotice] = useState("");
  const save = useMutation({ mutationFn: () => savePaymentSettings({ data: s }), onSuccess: async () => { setNotice("Tudo guardado."); await client.invalidateQueries({ queryKey: ["admin-payments"] }); } });
  const mz = <K extends keyof PaymentSettings["mz"]>(k: K, v: PaymentSettings["mz"][K]) => { setNotice(""); setS(p => ({ ...p, mz: { ...p.mz, [k]: v } })); };
  const br = <K extends keyof PaymentSettings["br"]>(k: K, v: PaymentSettings["br"][K]) => { setNotice(""); setS(p => ({ ...p, br: { ...p.br, [k]: v } })); };
  const updated = data.updatedAt ? new Intl.DateTimeFormat("pt-PT", { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.updatedAt)) : "nunca";
  return <div className="min-h-screen bg-background">
    <header className="border-b border-border bg-card"><div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-5"><div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-md bg-secondary text-primary"><CreditCard className="size-6" /></span><div><p className="text-sm font-bold text-primary">NanoLingo · Administração</p><h1 className="font-display text-2xl font-bold">Pagamentos e planos</h1></div></div><Button variant="outline" asChild><Link to="/administracao"><ArrowLeft />Alunos</Link></Button></div></header>
    <main className="mx-auto grid max-w-5xl gap-6 px-5 py-7">
      <p className="text-sm text-muted-foreground">Estes dados ficam guardados e só os administradores os veem. O pagamento ainda não aparece aos alunos. Última alteração: {updated}.</p>
      <h2 className="font-display text-2xl font-bold">🇲🇿 Moçambique</h2>
      <Card title="Preços dos planos (MT)"><Field label="Plano Básico (MT)" value={s.mz.basic} placeholder="500" onChange={v => mz("basic", v)} /><Field label="Plano Avançado (MT)" value={s.mz.advanced} placeholder="900" onChange={v => mz("advanced", v)} /></Card>
      {(["mpesa", "emola"] as const).map(k => <Card key={k} title={k === "mpesa" ? "M-Pesa" : "e-Mola"}>
        <Field label="Número de transferência" value={s.mz[k].number} onChange={v => mz(k, { ...s.mz[k], number: v })} />
        <Field label="Nome do titular" value={s.mz[k].holder} onChange={v => mz(k, { ...s.mz[k], holder: v })} />
        <ImageField label="Ícone / foto" path={s.mz[k].icon} onChange={v => mz(k, { ...s.mz[k], icon: v })} />
      </Card>)}
      <Card title="Transferência bancária">
        <Field label="Nome do banco" value={s.mz.bank.bank} onChange={v => mz("bank", { ...s.mz.bank, bank: v })} />
        <Field label="Número da conta" value={s.mz.bank.account} onChange={v => mz("bank", { ...s.mz.bank, account: v })} />
        <Field label="NIB" value={s.mz.bank.nib} onChange={v => mz("bank", { ...s.mz.bank, nib: v })} />
        <Field label="Nome do titular" value={s.mz.bank.holder} onChange={v => mz("bank", { ...s.mz.bank, holder: v })} />
      </Card>
      <h2 className="mt-4 font-display text-2xl font-bold">🇧🇷 Brasil</h2>
      <Card title="Preços dos planos (R$)"><Field label="Plano Básico (R$)" value={s.br.basic} placeholder="29,90" onChange={v => br("basic", v)} /><Field label="Plano Avançado (R$)" value={s.br.advanced} placeholder="49,90" onChange={v => br("advanced", v)} /></Card>
      <Card title="Pix">
        <Field area label="Chave Pix / Copia e Cola — Básico" value={s.br.pixBasic} onChange={v => br("pixBasic", v)} />
        <Field area label="Chave Pix / Copia e Cola — Avançado" value={s.br.pixAdvanced} onChange={v => br("pixAdvanced", v)} />
        <ImageField label="QR Code — Básico" path={s.br.qrBasic} onChange={v => br("qrBasic", v)} />
        <ImageField label="QR Code — Avançado" path={s.br.qrAdvanced} onChange={v => br("qrAdvanced", v)} />
        <Field label="Nome do titular" value={s.br.holder} onChange={v => br("holder", v)} />
      </Card>
      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-border bg-background py-4">
        <Button disabled={save.isPending} onClick={() => save.mutate()}><Save />{save.isPending ? "A guardar…" : "Guardar tudo"}</Button>
        {notice && <p role="status" className="text-sm font-semibold text-primary">{notice}</p>}
        {save.error && <p role="alert" className="text-sm text-destructive">{save.error.message}</p>}
      </div>
    </main>
  </div>;
}
