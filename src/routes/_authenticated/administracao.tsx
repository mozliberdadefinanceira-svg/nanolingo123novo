import { createFileRoute, Link, useNavigate, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { zodValidator } from "@tanstack/zod-adapter";
import { ArrowLeft, CircleCheck, CreditCard, Globe2, LockKeyhole, RefreshCw, Search, ShieldCheck, UnlockKeyhole, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { COUNTRIES } from "@/lib/account";
import { LEVELS } from "@/lib/content";
import { changeStudentAccess, getAdminStudents } from "@/lib/admin.functions";
import { AdminTabs } from "@/components/AdminTabs";
import { getPendingPaymentCount } from "@/lib/plans.functions";
import { enteredToday, filterStudents, studentClass, studentSummary } from "@/lib/admin";

const studentsQuery = queryOptions({ queryKey: ["admin-students"], queryFn: () => getAdminStudents(), staleTime: 0, refetchInterval: 60000, retry: false });
const pendingPaymentsQuery = queryOptions({ queryKey: ["admin-pending-payments"], queryFn: () => getPendingPaymentCount(), staleTime: 0, refetchInterval: 60000, retry: false });
const searchSchema = z.object({ q: z.string().default(""), country: z.string().default(""), classe: z.string().default(""), status: z.enum(["", "today", "away"]).default(""), created: z.enum(["", "today", "yesterday", "week"]).default("") });
export const Route = createFileRoute("/_authenticated/administracao")({
  validateSearch: zodValidator(searchSchema),
  head: () => ({ meta: [
    { title: "Administração de alunos — NanoLingo" },
    { name: "description", content: "Alunos, Classes, atividade e gestão de acesso no NanoLingo." },
    { property: "og:title", content: "Administração de alunos — NanoLingo" },
    { property: "og:description", content: "Painel protegido de gestão de alunos e acesso do NanoLingo." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "noindex, nofollow" },
  ] }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(studentsQuery), context.queryClient.ensureQueryData(pendingPaymentsQuery)]),
  pendingComponent: () => <div role="status" className="p-8 text-center text-muted-foreground">A carregar alunos…</div>,
  errorComponent: AdminError,
  notFoundComponent: () => <div className="p-8">Painel não encontrado.</div>,
  component: AdminPanel,
});
function AdminError({ error }: ErrorComponentProps) {
  const router = useRouter();
  return <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-5 p-6 text-center"><ShieldCheck className="size-12 text-primary" /><h1 className="font-display text-3xl font-bold">Administração</h1><p role="alert">{error instanceof Error ? error.message : "Não foi possível abrir o painel."}</p><div className="flex gap-3"><Button variant="outline" asChild><Link to="/definicoes"><ArrowLeft />Voltar</Link></Button><Button onClick={() => void router.invalidate()}><RefreshCw />Tentar novamente</Button></div></main>;
}
function AdminPanel() {
  const { data: rows, isFetching, error: refreshError } = useSuspenseQuery(studentsQuery);
  const { data: pendingPayments } = useSuspenseQuery(pendingPaymentsQuery);
  const filters = Route.useSearch(), navigate = useNavigate({ from: Route.fullPath });
  const client = useQueryClient();
  const [notice, setNotice] = useState("");
  const mutation = useMutation({ mutationFn: (input: { userId: string; fullAccess: boolean }) => changeStudentAccess({ data: input }), onSuccess: async (result) => {
    setNotice(result.fullAccess ? "Acesso total liberado." : "Acesso total revogado. O aluno voltou ao acesso gratuito.");
    await client.invalidateQueries({ queryKey: ["admin-students"] });
  } });
  const now = new Date(), zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const summary = studentSummary(rows, now, zone), visible = filterStudents(rows, filters, now, zone);
  const change = (key: keyof typeof filters, value: string) => void navigate({ search: prev => ({ ...prev, [key]: value }), replace: true });
  const date = (v: string | null) => v ? new Intl.DateTimeFormat("pt-PT", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(v)) : "Sem acesso registado";
  const selectClass = "h-10 min-w-0 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
  return <div className="min-h-screen bg-background">
    <header className="border-b border-border bg-card"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8"><div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-md bg-secondary text-primary"><ShieldCheck className="size-6" /></span><div><p className="text-sm font-bold text-primary">NanoLingo</p><h1 className="font-display text-2xl font-bold">Administração</h1></div></div><div className="flex gap-2"><Button variant="outline" asChild><Link to="/administracao/pagamentos"><CreditCard />Pagamentos</Link></Button><Button variant="outline" asChild><Link to="/administracao/solicitacoes"><CircleCheck />Solicitações</Link></Button><Button variant="outline" asChild><Link to="/definicoes"><ArrowLeft />Aplicativo</Link></Button><Button variant="outline" size="icon" aria-label="Atualizar alunos" title="Atualizar alunos" disabled={isFetching} onClick={() => void client.invalidateQueries({ queryKey: ["admin-students"] })}><RefreshCw className={isFetching ? "animate-spin" : ""} /></Button></div></div></header>
    <main className="mx-auto max-w-7xl px-5 py-7 sm:px-8">
      <div className="mb-6"><AdminTabs active="admin" /></div>
      <div className="mb-5"><h2 className="font-display text-2xl font-bold">Os teus alunos</h2><p className="text-sm text-muted-foreground">{new Intl.DateTimeFormat("pt-PT", { dateStyle: "long" }).format(now)} · {zone}</p></div>
      {pendingPayments > 0 && <section role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-accent bg-accent/10 p-4" aria-label="Pagamentos pendentes">
        <div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground"><CreditCard className="size-5" /></span><div><h3 className="font-display text-xl font-bold">{pendingPayments} {pendingPayments === 1 ? "pagamento pendente" : "pagamentos pendentes"}</h3><p className="text-sm text-muted-foreground">Há comprovativos à espera de confirmação.</p></div></div>
        <Button asChild><Link to="/administracao/solicitacoes"><CircleCheck />Rever solicitações</Link></Button>
      </section>}
      <section aria-label="Resumo dos alunos" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[{ label: "Alunos cadastrados", value: summary.total, Icon: Users }, { label: "Entraram hoje", value: summary.active, Icon: CircleCheck }, { label: "Acesso total liberado", value: summary.full, Icon: UnlockKeyhole }, { label: "Acesso gratuito", value: summary.free, Icon: LockKeyhole }].map(({ label, value, Icon }) => <article key={label} className="rounded-lg border border-border bg-card p-5"><div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold text-muted-foreground">{label}</p><Icon className="size-5 text-primary" /></div><p className="mt-3 font-display text-4xl font-bold">{value}</p></article>)}
      </section>
      <section className="my-7 border-y border-border py-5" aria-label="Alunos por país"><h3 className="mb-3 flex items-center gap-2 text-sm font-bold"><Globe2 className="size-4 text-primary" />Distribuição por país</h3><div className="flex flex-wrap gap-x-7 gap-y-3">{COUNTRIES.map(c => <div key={c.code} className="flex items-center gap-2 text-sm"><span className="text-xl">{c.flag}</span><span>{c.name}</span><strong className="text-primary">{summary.countries[c.code] ?? 0}</strong></div>)}{Object.entries(summary.countries).filter(([code]) => !COUNTRIES.some(c => c.code === code)).map(([code, count]) => <div key={code}>{code} · {count}</div>)}</div></section>
      <section aria-label="Lista de alunos">
        <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar contas recentes"><span className="mr-1 text-sm font-bold">Contas recentes:</span>{([{ id: "", label: "Todas" }, { id: "today", label: "Criadas hoje" }, { id: "yesterday", label: "Ontem" }, { id: "week", label: "Esta semana" }] as const).map(item => <Button key={item.id} type="button" size="sm" variant={filters.created === item.id ? "default" : "outline"} aria-pressed={filters.created === item.id} onClick={() => change("created", item.id)}>{item.label}</Button>)}</div>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(240px,2fr)_1fr_1fr_1fr]"><div className="relative"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Pesquisar alunos" placeholder="Nome, celular ou e-mail" value={filters.q} onChange={e => change("q", e.target.value)} className="h-10 pl-9" /></div><select aria-label="Filtrar por país" className={`${selectClass} border-primary/60 bg-primary/5 font-semibold`} value={filters.country} onChange={e => change("country", e.target.value)}><option value="">🌐 Todos os países</option>{COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.flag} {c.name}</option>)}</select><select aria-label="Filtrar por Classe" className={selectClass} value={filters.classe} onChange={e => change("classe", e.target.value)}><option value="">Todas as Classes</option>{LEVELS.map(l => <option key={l.n} value={l.n}>Classe {l.n}</option>)}</select><select aria-label="Filtrar por atividade" className={selectClass} value={filters.status} onChange={e => change("status", e.target.value)}><option value="">Todos os estados de hoje</option><option value="today">Entrou hoje</option><option value="away">Não entrou hoje</option></select></div>
        <div className="mb-3 flex items-center justify-between gap-3 text-sm text-muted-foreground"><p>{visible.length} de {rows.length} alunos</p>{Object.values(filters).some(Boolean) && <Button variant="ghost" size="sm" onClick={() => void navigate({ search: { q: "", country: "", classe: "", status: "", created: "" }, replace: true })}>Limpar filtros</Button>}</div>
        {notice && <p role="status" className="mb-3 text-sm font-semibold text-primary">{notice}</p>}{(mutation.error || refreshError) && <p role="alert" className="mb-3 text-sm text-destructive">{mutation.error?.message ?? refreshError?.message}</p>}
        <div className="overflow-x-auto rounded-lg border border-border bg-card"><table className="w-full min-w-[900px] text-left text-sm"><thead className="border-b border-border bg-muted/50"><tr>{["Aluno", "Contacto", "Classe", "Atividade", "Acesso", "Ação"].map(h => <th key={h} scope="col" className="px-5 py-4 font-semibold text-muted-foreground">{h}</th>)}</tr></thead><tbody>{visible.map(s => { const country = COUNTRIES.find(c => c.code === s.country), active = enteredToday(s, now, zone), busy = mutation.isPending; return <tr key={s.id} className="border-b border-border last:border-0 hover:bg-muted/30"><td className="px-5 py-4 font-bold">{s.name || "Sem nome"}</td><td className="px-5 py-4"><p className="break-all">{country?.flag ?? "🌐"} {s.contact || "Sem contacto"}</p><p className="mt-1 text-xs text-muted-foreground">{country?.name ?? s.country}{!s.contact.startsWith("+") && country ? ` · +${country.dial}` : ""}</p></td><td className="whitespace-nowrap px-5 py-4 font-semibold">Classe {studentClass(s.progress)}</td><td className="px-5 py-4"><p className={`flex items-center gap-2 whitespace-nowrap font-semibold ${active ? "text-success" : "text-muted-foreground"}`}><span className={`size-2 shrink-0 rounded-full ${active ? "bg-success" : "bg-muted-foreground"}`} />{active ? "Entrou hoje" : "Não entrou hoje"}</p><p className="mt-1 whitespace-nowrap text-xs text-muted-foreground">{date(s.lastAccessAt)}</p><p className="mt-1 whitespace-nowrap text-xs text-muted-foreground">Prática: {s.lastPracticeDay ? new Intl.DateTimeFormat("pt-PT", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${s.lastPracticeDay}T00:00:00Z`)) : "ainda não registada"}</p></td><td className="px-5 py-4"><span className={`whitespace-nowrap text-xs font-bold ${s.fullAccess ? "text-primary" : "text-muted-foreground"}`}>{s.fullAccess ? "Total liberado" : "Gratuito"}</span></td><td className="px-5 py-4"><Button variant={s.fullAccess ? "outline" : "default"} size="sm" disabled={busy} aria-label={`${s.fullAccess ? "Revogar" : "Liberar"} acesso de ${s.name || s.contact}`} onClick={() => { setNotice(""); mutation.mutate({ userId: s.id, fullAccess: !s.fullAccess }); }}>{mutation.isPending && mutation.variables?.userId === s.id ? <RefreshCw className="animate-spin" /> : s.fullAccess ? <LockKeyhole /> : <UnlockKeyhole />}{s.fullAccess ? "Revogar" : "Liberar acesso"}</Button></td></tr>; })}</tbody></table>{visible.length === 0 && <div className="px-5 py-14 text-center text-muted-foreground"><Users className="mx-auto mb-3 size-8" /><p>{rows.length ? "Nenhum aluno corresponde aos filtros." : "Ainda não há alunos cadastrados."}</p></div>}</div>
      </section>
    </main>
  </div>;
}
