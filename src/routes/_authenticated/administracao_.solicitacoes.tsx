import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Check, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listPaymentRequests, reviewPaymentRequest } from "@/lib/plans.functions";
import { METHODS, PLAN_LABEL, REJECTION_REASONS, type Method, type Plan } from "@/lib/plans";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

const requestsQuery = queryOptions({ queryKey: ["admin-payment-requests"], queryFn: () => listPaymentRequests(), staleTime: 0, retry: false });
export const Route = createFileRoute("/_authenticated/administracao_/solicitacoes")({
  head: () => ({ meta: [
    { title: "Solicitações de pagamento — NanoLingo" },
    { name: "description", content: "Comprovativos enviados pelos alunos e ativação de planos." },
    { property: "og:title", content: "Solicitações de pagamento — NanoLingo" },
    { property: "og:description", content: "Painel de aprovação de planos do NanoLingo." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex, nofollow" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(requestsQuery),
  pendingComponent: () => <div role="status" className="p-8 text-center text-muted-foreground">A carregar solicitações…</div>,
  errorComponent: ({ error }) => <main className="p-8 text-center"><p role="alert">{error instanceof Error ? error.message : "Não foi possível abrir."}</p><Button variant="outline" asChild className="mt-4"><Link to="/administracao"><ArrowLeft />Voltar</Link></Button></main>,
  component: Requests,
});
const STATUS: Record<string, string> = { pending: "Pendente", approved: "Aprovado", rejected: "Recusado" };

function Requests() {
  const { data: rows } = useSuspenseQuery(requestsQuery);
  const client = useQueryClient();
  const [filter, setFilter] = useState<"pending" | "all">("pending"), [notice, setNotice] = useState("");
  const [rejectId, setRejectId] = useState<string | null>(null), [reason, setReason] = useState("");
  const [reviewError, setReviewError] = useState("");
  const reviewRequest = useServerFn(reviewPaymentRequest);
  const review = useMutation({
    mutationFn: (v: { id: string; approve: boolean; reason?: string }) => reviewRequest({ data: v }),
    onSuccess: async (_r, v) => { setRejectId(null); setReason(""); setReviewError(""); setNotice(v.approve ? "Comprovativo confirmado. Plano ativado definitivamente." : "Pagamento rejeitado. Acesso encerrado e motivo enviado ao aluno."); await client.invalidateQueries({ queryKey: ["admin-payment-requests"] }); await client.invalidateQueries({ queryKey: ["admin-pending-payments"] }); await client.invalidateQueries({ queryKey: ["admin-students"] }); await client.invalidateQueries({ queryKey: ["payment-status"] }); await client.invalidateQueries({ queryKey: ["my-plan"] }); },
    onError: (e) => { const message = e instanceof Error ? e.message : "Erro."; setNotice(message); setReviewError(message); },
  });
  const visible = filter === "pending" ? rows.filter(r => r.status === "pending") : rows;
  return <main className="mx-auto max-w-5xl p-5 sm:p-8">
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-2xl font-bold">Solicitações de pagamento</h1>
      <div className="flex gap-2"><Button variant={filter === "pending" ? "default" : "outline"} onClick={() => setFilter("pending")}>Pendentes ({rows.filter(r => r.status === "pending").length})</Button><Button variant={filter === "all" ? "default" : "outline"} onClick={() => setFilter("all")}>Todas</Button><Button variant="outline" asChild><Link to="/administracao"><ArrowLeft />Alunos</Link></Button></div>
    </div>
    {notice && <p role="status" className="mb-4 rounded-md bg-secondary p-3 text-sm font-semibold">{notice}</p>}
    <div className="grid gap-3">
      {visible.map(r => <article key={r.id} className="rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap justify-between gap-2"><div><p className="font-bold">{r.name || "Sem nome"} <span className="font-normal text-muted-foreground">· {r.contact}</span></p>
          <p className="text-sm">Plano <b>{PLAN_LABEL[r.plan as Plan]}</b> · {METHODS[r.method as Method]} · {r.country === "BR" ? `R$ ${r.amount}` : `${r.amount} MT`}</p>
          <p className="text-xs text-muted-foreground">{new Intl.DateTimeFormat("pt-PT", { dateStyle: "medium", timeStyle: "short" }).format(new Date(r.created_at))} · {STATUS[r.status]}</p></div>
        </div>
        {r.reference && <p className="mt-2 text-sm">Transação: <b className="break-all">{r.reference}</b></p>}
        {r.proofUrl && <a href={r.proofUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary underline"><FileText className="size-4" />Ver comprovativo</a>}
        {r.rejection_reason && <p className="mt-2 break-words text-sm text-destructive">Motivo da rejeição: {r.rejection_reason}</p>}
        {r.status === "pending" && <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" className="h-auto whitespace-normal" disabled={review.isPending} onClick={() => review.mutate({ id: r.id, approve: true })}><Check />Confirmar: verdadeiro e não duplicado</Button><Button size="sm" variant="outline" disabled={review.isPending} onClick={() => { setRejectId(r.id); setReason(""); setReviewError(""); }}><X />Rejeitar</Button></div>}
      </article>)}
      {visible.length === 0 && <p className="py-12 text-center text-muted-foreground">Sem solicitações {filter === "pending" ? "pendentes" : ""}.</p>}
    </div>
    <Dialog open={rejectId !== null} onOpenChange={open => { if (!open && !review.isPending) setRejectId(null); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>Rejeitar pagamento</DialogTitle><DialogDescription>O aluno voltará ao plano gratuito e receberá o motivo abaixo.</DialogDescription></DialogHeader>
        <label className="grid gap-1 text-sm font-semibold">Motivo pré-configurado
          <select className="w-full rounded-md border border-input bg-background p-2 text-foreground" value={REJECTION_REASONS.some(r => r === reason) ? reason : ""} onChange={e => setReason(e.target.value)}>
            <option value="">Escrever motivo manualmente</option>{REJECTION_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Motivo enviado ao aluno<Textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={1000} rows={4} placeholder="Explica por que o pagamento foi recusado…" /></label>
        {reviewError && <p role="alert" className="text-sm text-destructive">{reviewError}</p>}
        <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" disabled={review.isPending} onClick={() => setRejectId(null)}>Cancelar</Button><Button variant="destructive" disabled={review.isPending || reason.trim().length < 3} onClick={() => { if (rejectId) review.mutate({ id: rejectId, approve: false, reason }); }}>{review.isPending ? "A guardar…" : "Rejeitar e encerrar acesso"}</Button></div>
      </DialogContent>
    </Dialog>
  </main>;
}
