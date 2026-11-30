import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Pencil, Wallet as WalletIcon } from "lucide-react";
import { Shell } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { inviteLink } from "@/lib/referral";
import { PUBLIC_APP_ORIGIN } from "@/lib/whatsapp-share";
import { getPartnerOverview, requestWithdrawal, savePayout, type PartnerOverview } from "@/lib/partners.functions";
import { getCheckout, getPaymentImageUrl } from "@/lib/plans.functions";
import { availableBalance, canWithdraw, commissionStatus, insufficientMessage, money, PIX_KEY_TYPES, type Currency, type PixKeyType } from "@/lib/partners";
import { asPlan, PLAN_LABEL } from "@/lib/plans";

const overviewQuery = queryOptions({ queryKey: ["partner-overview"], queryFn: () => getPartnerOverview(), staleTime: 0 });
export const Route = createFileRoute("/_authenticated/parceiros")({
  head: () => ({ meta: [
    { title: "Parceiros — NanoLingo" },
    { name: "description", content: "O teu link de parceiro NanoLingo, a tua rede de convidados, comissões e saques." },
    { property: "og:title", content: "Parceiros — NanoLingo" },
    { property: "og:description", content: "Convida, acompanha a tua rede e levanta as tuas comissões." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(overviewQuery),
  pendingComponent: () => <Shell><p role="status" className="p-8 text-center text-muted-foreground">A carregar…</p></Shell>,
  errorComponent: ({ error }) => <Shell><p role="alert" className="p-8 text-center">{error instanceof Error ? error.message : "Erro."}</p></Shell>,
  component: Partners,
});

const STATUS: Record<string, string> = { pending: "Em análise", paid: "Pago", rejected: "Rejeitado" };
const date = (s: string) => new Date(s).toLocaleDateString("pt-PT");

function CopyBtn({ value, label }: { value: string; label: string }) {
  const [ok, setOk] = useState(false);
  return <Button variant="outline" size="sm" onClick={() => { void navigator.clipboard?.writeText(value); setOk(true); setTimeout(() => setOk(false), 1500); }}>{ok ? <Check /> : <Copy />}{label}</Button>;
}
function SignedIcon({ path, alt }: { path: string; alt: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    if (!path) { setUrl(""); return; }
    void getPaymentImageUrl({ data: { path } }).then(signed => { if (active) setUrl(signed); }).catch(() => { if (active) setUrl(""); });
    return () => { active = false; };
  }, [path]);
  return url ? <img src={url} alt={alt} className="size-6 rounded object-contain" /> : null;
}
export function PixIcon() { return <span aria-hidden className="flex size-6 items-center justify-center rounded bg-primary text-[10px] font-black text-primary-foreground">PIX</span>; }

function WalletCard({ c, data, icons }: { c: Currency; data: PartnerOverview; icons: { mpesa: string; emola: string } }) {
  const w = data.wallets[c], avail = availableBalance(w), saved = data.payout[c];
  const client = useQueryClient(), request = useServerFn(requestWithdrawal), save = useServerFn(savePayout);
  const [editing, setEditing] = useState(false), [open, setOpen] = useState(false);
  const [holder, setHolder] = useState(saved?.holder ?? ""), [method, setMethod] = useState(saved?.method ?? (c === "BRL" ? "pix" : "mpesa"));
  const [account, setAccount] = useState(saved?.account ?? ""), [keyType, setKeyType] = useState<string>(saved?.keyType || "phone");
  const [msg, setMsg] = useState("");
  const payload = { currency: c, holder, method, account, keyType: c === "BRL" ? keyType : "" };
  const go = useMutation({ mutationFn: () => request({ data: payload }), onSuccess: r => { setMsg(`✅ Pedido de saque de ${money(r.amount, c)} enviado para análise.`); setOpen(false); setEditing(false); void client.invalidateQueries({ queryKey: ["partner-overview"] }); }, onError: e => setMsg(e instanceof Error ? e.message : "Erro.") });
  const keep = useMutation({ mutationFn: () => save({ data: payload }), onSuccess: () => { setEditing(false); setMsg("Dados de saque guardados."); void client.invalidateQueries({ queryKey: ["partner-overview"] }); }, onError: e => setMsg(e instanceof Error ? e.message : "Erro.") });
  const enough = canWithdraw(w, c), showForm = open && (!saved || editing);
  const methods = c === "BRL" ? [["pix", "Pix"]] : [["mpesa", "M-Pesa"], ["emola", "e-Mola"]];
  return <section className="rounded-2xl border border-border bg-card p-5">
    <h2 className="flex items-center gap-2 font-display text-xl font-bold"><WalletIcon className="size-5" />Carteira {c === "BRL" ? "R$ (Brasil)" : "MT (Moçambique)"}</h2>
    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
      <div className="rounded-xl bg-secondary p-3"><p className="text-xs text-muted-foreground">Pendente</p><p className="font-bold">{money(w.pending, c)}</p></div>
      <div className="rounded-xl bg-secondary p-3"><p className="text-xs text-muted-foreground">Disponível</p><p className="font-bold text-primary">{money(avail, c)}</p></div>
      <div className="rounded-xl bg-secondary p-3"><p className="text-xs text-muted-foreground">Total sacado</p><p className="font-bold">{money(w.withdrawn, c)}</p></div>
    </div>
    {w.inReview > 0 && <p className="mt-2 text-sm text-muted-foreground">⏳ {money(w.inReview, c)} em análise pelo administrador.</p>}
    <Button className="mt-4 w-full" disabled={!enough || go.isPending} onClick={() => { setMsg(""); if (saved && !editing) go.mutate(); else setOpen(true); }}>{go.isPending ? "A enviar…" : `Solicitar saque de ${money(avail, c)}`}</Button>
    {!enough && <p className="mt-2 text-center text-sm text-muted-foreground">{insufficientMessage}</p>}
    {saved && !editing && <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm">
      <span className="flex items-center gap-2">{saved.method === "pix" ? <PixIcon /> : <SignedIcon path={icons[saved.method as "mpesa" | "emola"]} alt={saved.method} />}<span><b>{saved.holder}</b> · {saved.method === "pix" ? `Pix (${PIX_KEY_TYPES[saved.keyType as PixKeyType] ?? ""})` : saved.method === "emola" ? "e-Mola" : "M-Pesa"} · {saved.account}</span></span>
      <Button variant="ghost" size="sm" onClick={() => { setEditing(true); setOpen(true); }}><Pencil />Editar dados de saque</Button>
    </div>}
    {(showForm || editing) && <form className="mt-4 space-y-3" onSubmit={e => { e.preventDefault(); setMsg(""); if (enough) go.mutate(); else keep.mutate(); }}>
      <label className="block text-sm font-semibold">Nome do titular da conta<Input required minLength={3} value={holder} onChange={e => setHolder(e.target.value)} /></label>
      <div className="flex gap-2">{methods.map(([m, label]) => <Button key={m} type="button" variant={method === m ? "default" : "outline"} onClick={() => setMethod(m!)}>{m === "pix" ? <PixIcon /> : <SignedIcon path={icons[m as "mpesa" | "emola"]} alt={label!} />}{label}</Button>)}</div>
      {c === "BRL" && <div className="flex flex-wrap gap-2">{(Object.keys(PIX_KEY_TYPES) as PixKeyType[]).map(k => <Button key={k} type="button" size="sm" variant={keyType === k ? "default" : "outline"} onClick={() => setKeyType(k)}>{PIX_KEY_TYPES[k]}</Button>)}</div>}
      <label className="block text-sm font-semibold">{c === "BRL" ? "Chave Pix" : "Número de telefone"}<Input required minLength={5} value={account} onChange={e => setAccount(e.target.value)} inputMode={c === "MZN" || keyType === "phone" || keyType === "cpf" ? "tel" : "text"} /></label>
      <div className="flex gap-2"><Button type="submit" disabled={go.isPending || keep.isPending}>{enough ? "Confirmar saque" : "Guardar dados"}</Button>{saved && <Button type="button" variant="ghost" onClick={() => { setEditing(false); setOpen(false); }}>Cancelar</Button>}</div>
    </form>}
    {msg && <p role="status" className="mt-3 text-sm">{msg}</p>}
  </section>;
}

function Partners() {
  const { data } = useSuspenseQuery(overviewQuery);
  const { data: checkout } = useQuery({ queryKey: ["checkout"], queryFn: () => getCheckout() });
  const icons = { mpesa: checkout?.settings.mz.mpesa.icon ?? "", emola: checkout?.settings.mz.emola.icon ?? "" };
  const link = data.code ? inviteLink(PUBLIC_APP_ORIGIN, data.code) : "";
  const now = new Date();
  if (data.isAdmin) return <Shell><div className="mx-auto max-w-xl p-6"><h1 className="font-display text-3xl font-bold">Parceiros</h1><p className="mt-3 text-muted-foreground">Administradores não participam como parceiros. Usa o painel “Parceiros e caixa” na Administração.</p></div></Shell>;
  return <Shell><div className="mx-auto max-w-2xl space-y-6 p-5">
    <div><h1 className="font-display text-3xl font-bold">Parceiros</h1><p className="mt-1 text-muted-foreground">Ganha comissão por cada plano vendido com o teu convite: Básico 100 MT / R$ 10,00 · Avançado 165 MT / R$ 16,90.</p></div>
    <section className="rounded-2xl border border-border bg-card p-5">
      <p className="text-sm text-muted-foreground">O teu código</p><p className="font-display text-3xl font-black tracking-widest">{data.code ?? "—"}</p>
      <p className="mt-2 break-all text-sm">{link}</p>
      <div className="mt-3 flex flex-wrap gap-2"><CopyBtn value={link} label="Copiar link completo" /><CopyBtn value={data.code ?? ""} label="Copiar só o código" /></div>
    </section>
    <WalletCard c="MZN" data={data} icons={icons} />
    <WalletCard c="BRL" data={data} icons={icons} />
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-display text-xl font-bold">1º nível · convidados diretos ({data.level1.length})</h2>
      {data.level1.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Ainda ninguém entrou com o teu código.</p> :
        <ul className="mt-3 divide-y divide-border">{data.level1.map(p => <li key={p.id} className="py-3 text-sm">
          <p className="flex justify-between gap-2"><b>{p.name || "Aluno"}</b><span>{PLAN_LABEL[asPlan(p.plan)]}</span></p>
          <p className="text-muted-foreground">Registo: {date(p.joinedAt)}</p>
          {p.commissions.map((c, i) => <p key={i}>💰 {money(c.amount, c.currency)} · Plano {PLAN_LABEL[asPlan(c.plan)]} · <b>{commissionStatus(c.availableAt, now)}</b></p>)}
        </li>)}</ul>}
    </section>
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-display text-xl font-bold">2º nível · rede indireta ({data.level2.length})</h2>
      {data.level2.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Quando os teus convidados convidarem alguém, aparece aqui.</p> :
        <ul className="mt-3 divide-y divide-border">{data.level2.map((p, i) => <li key={i} className="py-2 text-sm"><b>{p.name || "Aluno"}</b> · via {p.via || "—"} · {date(p.joinedAt)}</li>)}</ul>}
    </section>
    {data.withdrawals.length > 0 && <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-display text-xl font-bold">Os teus saques</h2>
      <ul className="mt-3 divide-y divide-border">{data.withdrawals.map(w => <li key={w.id} className="py-2 text-sm"><p className="flex justify-between"><span>{date(w.createdAt)} · {money(w.amount, w.currency)}</span><b>{STATUS[w.status] ?? w.status}</b></p>{w.status === "rejected" && <p className="text-destructive">Motivo: {w.reason}. O valor voltou ao teu saldo disponível.</p>}</li>)}</ul>
    </section>}
  </div></Shell>;
}
