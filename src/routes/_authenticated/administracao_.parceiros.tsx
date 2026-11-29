import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Check, Copy, History, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AdminTabs } from "@/components/AdminTabs";
import { getAdminFinance, getPartnerNetwork, type PartnerNetwork, recordCashWithdrawal, reviewWithdrawal, type AdminFinance } from "@/lib/partners.functions";
import { cleanPixKey, filterWithdrawals, localMzNumber, money, PIX_KEY_TYPES, WITHDRAW_REJECTIONS, type Currency, type PixKeyType, type WithdrawalFilters } from "@/lib/partners";

const financeQuery = queryOptions({ queryKey: ["admin-finance"], queryFn: () => getAdminFinance(), staleTime: 0 });
const networkQuery = queryOptions({ queryKey: ["admin-partner-network"], queryFn: () => getPartnerNetwork(), staleTime: 0 });
export const Route = createFileRoute("/_authenticated/administracao_/parceiros")({
  head: () => ({ meta: [
    { title: "Parceiros e caixa — Administração NanoLingo" },
    { name: "description", content: "Caixa da plataforma, reserva dos parceiros, saques e ranking de parceiros." },
    { property: "og:title", content: "Parceiros e caixa — Administração NanoLingo" },
    { property: "og:description", content: "Gestão financeira de parceiros do NanoLingo." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(financeQuery), context.queryClient.ensureQueryData(networkQuery)]),
  pendingComponent: () => <p role="status" className="p-8 text-center text-muted-foreground">A carregar caixa…</p>,
  errorComponent: ({ error }) => <p role="alert" className="p-8 text-center">{error instanceof Error ? error.message : "Erro."}</p>,
  component: Finance,
});

const STATUS: Record<string, string> = { pending: "Em análise", paid: "Pago", rejected: "Rejeitado" };
function CopyBtn({ value, label }: { value: string; label: string }) {
  const [ok, setOk] = useState(false);
  return <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(value); setOk(true); setTimeout(() => setOk(false), 1500); }}>{ok ? <Check /> : <Copy />}{label}</Button>;
}

function CashCard({ c, row }: { c: Currency; row: AdminFinance["cash"][Currency] }) {
  const client = useQueryClient(), record = useServerFn(recordCashWithdrawal);
  const [open, setOpen] = useState(false), [amount, setAmount] = useState(""), [note, setNote] = useState(""), [err, setErr] = useState("");
  const m = useMutation({ mutationFn: () => record({ data: { currency: c, amount: Number(amount.replace(",", ".")), note } }), onSuccess: () => { setOpen(false); setAmount(""); setNote(""); void client.invalidateQueries({ queryKey: ["admin-finance"] }); }, onError: e => setErr(e instanceof Error ? e.message : "Erro.") });
  const cell = (label: string, v: number, strong = false) => <div className="rounded-lg bg-secondary p-3"><p className="text-xs text-muted-foreground">{label}</p><p className={strong ? "font-display text-xl font-bold text-primary" : "font-bold"}>{money(v, c)}</p></div>;
  return <section className="rounded-xl border border-border bg-card p-5">
    <h2 className="font-display text-xl font-bold">Caixa {c === "BRL" ? "R$" : "MT"}</h2>
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {cell("Faturamento total", row.revenue)}{cell("Reserva dos parceiros", row.reserve)}{cell("Saldo livre (lucro)", row.free, true)}
      {cell("Saques pagos a parceiros", row.partnerPaid)}{cell("Retiradas do administrador", row.adminOut)}{cell("Caixa atual", row.balance)}
    </div>
    {!open ? <Button className="mt-4" variant="outline" onClick={() => setOpen(true)}>Registrar Retirada do Administrador</Button> :
      <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); setErr(""); m.mutate(); }}>
        <label className="text-sm">Valor<Input required inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} className="w-32" /></label>
        <label className="flex-1 text-sm">Nota<Input value={note} onChange={e => setNote(e.target.value)} /></label>
        <Button type="submit" disabled={m.isPending}>Registar</Button><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
        {err && <p role="alert" className="w-full text-sm text-destructive">{err}</p>}
      </form>}
  </section>;
}

function WithdrawalRow({ w }: { w: AdminFinance["withdrawals"][number] }) {
  const client = useQueryClient(), review = useServerFn(reviewWithdrawal);
  const [rejecting, setRejecting] = useState(false), [reason, setReason] = useState(""), [err, setErr] = useState("");
  const m = useMutation({ mutationFn: (pay: boolean) => review({ data: { id: w.id, pay, reason } }), onSuccess: () => void client.invalidateQueries({ queryKey: ["admin-finance"] }), onError: e => setErr(e instanceof Error ? e.message : "Erro.") });
  const isPix = w.method === "pix", clean = isPix ? cleanPixKey(w.account, w.keyType) : localMzNumber(w.account);
  const method = isPix ? `Pix (${PIX_KEY_TYPES[w.keyType as PixKeyType] ?? w.keyType})` : w.method === "emola" ? "e-Mola" : "M-Pesa";
  return <li className="rounded-xl border border-border bg-card p-4 text-sm">
    <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-bold">{w.name || "Parceiro"}</p><p className="mt-0.5 text-xs text-muted-foreground">{w.currency === "MZN" ? "🇲🇿 Moçambique" : "🇧🇷 Brasil"}</p></div><div className="text-right"><p className="font-display text-lg font-bold">{money(w.amount, w.currency)}</p><span className={`text-xs font-bold ${w.status === "rejected" ? "text-destructive" : w.status === "paid" ? "text-success" : "text-muted-foreground"}`}>{STATUS[w.status] ?? w.status}</span></div></div>
    <dl className="mt-3 grid gap-2 rounded-lg bg-muted/50 p-3 sm:grid-cols-2">
      <div><dt className="text-xs text-muted-foreground">Titular</dt><dd className="font-semibold">{w.holder}</dd></div>
      <div><dt className="text-xs text-muted-foreground">Conta · {method}</dt><dd className="break-all font-semibold">{w.account}</dd></div>
      <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Data da solicitação</dt><dd className="font-semibold">{new Date(w.createdAt).toLocaleString("pt-PT")}</dd></div>
    </dl>
    {w.status === "rejected" && <p className="mt-2 text-destructive">Motivo: {w.reason}</p>}
    {w.status === "pending" && <div className="mt-3 flex flex-wrap gap-2">
      <CopyBtn value={clean} label={isPix ? "Copiar chave Pix" : `Copiar número (${clean})`} />
      <Button size="sm" disabled={m.isPending} onClick={() => { setErr(""); m.mutate(true); }}>Confirmar Pagamento</Button>
      <Button size="sm" variant="destructive" onClick={() => setRejecting(v => !v)}>Rejeitar Saque</Button>
    </div>}
    {rejecting && w.status === "pending" && <form className="mt-3 space-y-2" onSubmit={e => { e.preventDefault(); setErr(""); m.mutate(false); }}>
      <div className="flex flex-wrap gap-2">{WITHDRAW_REJECTIONS.map(r => <Button key={r} type="button" size="sm" variant="outline" onClick={() => setReason(r)}>{r}</Button>)}</div>
      <Input required minLength={3} placeholder="Motivo da rejeição" value={reason} onChange={e => setReason(e.target.value)} />
      <Button type="submit" size="sm" variant="destructive" disabled={m.isPending}>Rejeitar e estornar</Button>
    </form>}
    {err && <p role="alert" className="mt-2 text-destructive">{err}</p>}
  </li>;
}

const PLAN: Record<string, string> = { free: "Grátis", basic: "Básico", advanced: "Avançado" };
function NetworkSection() {
  const { data } = useSuspenseQuery(networkQuery);
  const total = data.reduce((n, p) => n + p.invited.length, 0);
  return <section aria-labelledby="network-title">
    <h2 id="network-title" className="font-display text-2xl font-bold">Rede de parceria</h2>
    <p className="mb-3 text-sm text-muted-foreground">{data.length} parceiros · {total} contas convidadas</p>
    {data.length === 0 ? <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">Ainda nenhum parceiro convidou contas.</p> :
    <div className="space-y-2">{data.map((p: PartnerNetwork[number]) => <details key={p.id} className="rounded-xl border border-border bg-card p-4">
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 font-bold"><span>{p.country === "BR" ? "🇧🇷" : "🇲🇿"} {p.name || "Parceiro"}</span><span className="text-sm text-primary">{p.invited.length} convidados</span></summary>
      <ul className="mt-3 divide-y divide-border text-sm">{p.invited.map((c, i) => <li key={i} className="py-2">
        <p className="flex flex-wrap justify-between gap-2"><span className="font-semibold">{c.country === "BR" ? "🇧🇷" : "🇲🇿"} {c.name || "Sem nome"}</span><span className="text-xs text-muted-foreground">{new Date(c.joinedAt).toLocaleDateString("pt-PT")} · Plano {PLAN[c.plan] ?? c.plan}</span></p>
        {c.sub.length > 0 && <p className="mt-1 pl-4 text-xs text-muted-foreground">↳ 2º nível: {c.sub.map(x => x.name || "Sem nome").join(", ")}</p>}
      </li>)}</ul>
    </details>)}</div>}
  </section>;
}

function Finance() {
  const { data } = useSuspenseQuery(financeQuery);
  const [view, setView] = useState<WithdrawalFilters["view"]>("pending");
  const [country, setCountry] = useState<WithdrawalFilters["country"]>("");
  const [from, setFrom] = useState(""), [to, setTo] = useState("");
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const list = filterWithdrawals(data.withdrawals, { view, country, from, to }, zone);
  const pendingCount = data.withdrawals.filter(w => w.status === "pending").length;
  const historyCount = data.withdrawals.length - pendingCount;
  const filtered = !!country || !!from || !!to;
  const selectClass = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
  return <main className="mx-auto max-w-5xl space-y-6 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><AdminTabs active="partners" /><Button variant="outline" asChild><Link to="/definicoes"><ArrowLeft />Aplicativo</Link></Button></div>
    <h1 className="font-display text-3xl font-bold">Saldo e caixa</h1>
    <div className="grid gap-4 lg:grid-cols-2"><CashCard c="MZN" row={data.cash.MZN} /><CashCard c="BRL" row={data.cash.BRL} /></div>
    <NetworkSection />
    <section aria-labelledby="withdrawals-title">
      <h2 id="withdrawals-title" className="mb-3 font-display text-2xl font-bold">Saques dos parceiros</h2>
      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Estado dos saques">
        <Button id="withdrawals-pending" role="tab" aria-selected={view === "pending"} variant={view === "pending" ? "default" : "outline"} className="h-auto whitespace-normal py-3" onClick={() => setView("pending")}><Clock3 />Saques Pendentes ({pendingCount})</Button>
        <Button id="withdrawals-history" role="tab" aria-selected={view === "history"} variant={view === "history" ? "default" : "outline"} className="h-auto whitespace-normal py-3" onClick={() => setView("history")}><History />Histórico de Pagos/Rejeitados ({historyCount})</Button>
      </div>
      <div className="my-4 grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-3" aria-label="Filtros de saques">
        <label className="text-xs font-bold">País<select aria-label="Filtrar saques por país" className={`${selectClass} mt-1`} value={country} onChange={e => setCountry(e.target.value as WithdrawalFilters["country"])}><option value="">🌐 Todos</option><option value="MZ">🇲🇿 Moçambique</option><option value="BR">🇧🇷 Brasil</option></select></label>
        <label className="text-xs font-bold">Data inicial<Input aria-label="Data inicial dos saques" type="date" className="mt-1" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label className="text-xs font-bold">Data final<Input aria-label="Data final dos saques" type="date" className="mt-1" value={to} onChange={e => setTo(e.target.value)} /></label>
        {filtered && <Button variant="ghost" size="sm" className="w-fit sm:col-span-3" onClick={() => { setCountry(""); setFrom(""); setTo(""); }}>Limpar filtros</Button>}
      </div>
      <div role="tabpanel" aria-labelledby={view === "pending" ? "withdrawals-pending" : "withdrawals-history"}>
        <p className="mb-3 text-sm text-muted-foreground">{list.length} {list.length === 1 ? "saque encontrado" : "saques encontrados"}</p>
        {list.length === 0 ? <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">Nenhum saque {view === "pending" ? "pendente" : "no histórico"} com estes filtros.</p> : <ul className="space-y-3">{list.map(w => <WithdrawalRow key={w.id} w={w} />)}</ul>}
      </div>
    </section>
    <section>
      <h2 className="mb-3 font-display text-2xl font-bold">Ranking de parceiros</h2>
      {data.ranking.length === 0 ? <p className="text-muted-foreground">Ainda não há parceiros com convidados.</p> :
        <ol className="divide-y divide-border rounded-xl border border-border bg-card">{data.ranking.map((r, i) => <li key={i} className="flex flex-wrap justify-between gap-2 p-3 text-sm"><span><b>{i + 1}. {r.name || "Parceiro"}</b> · {r.invited} indicados</span><span>{money(r.mzn, "MZN")} · {money(r.brl, "BRL")}</span></li>)}</ol>}
    </section>
    {data.adminWithdrawals.length > 0 && <section><h2 className="mb-3 font-display text-xl font-bold">Retiradas do administrador</h2><ul className="text-sm">{data.adminWithdrawals.map((a, i) => <li key={i}>{new Date(a.createdAt).toLocaleDateString("pt-PT")} · {money(a.amount, a.currency)} {a.note && `· ${a.note}`}</li>)}</ul></section>}
  </main>;
}
