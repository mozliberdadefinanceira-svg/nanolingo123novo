import { useEffect, useSyncExternalStore } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { getPaymentStatus } from "@/lib/plans.functions";
import { localAccountId, subscribeAccount } from "@/lib/local-account";
import { asPlan, paymentSupportLink, PLAN_LABEL } from "@/lib/plans";
import { Button } from "@/components/ui/button";

export function PaymentNotice() {
  const id = useSyncExternalStore(subscribeAccount, localAccountId, () => null);
  const client = useQueryClient();
  const { data } = useQuery({ queryKey: ["payment-status", id], enabled: Boolean(id), queryFn: () => getPaymentStatus(), refetchInterval: 15000, staleTime: 0 });
  const request = data?.request;
  useEffect(() => {
    if (!data) return;
    client.setQueryData(["my-plan"], data.plan);
    void client.invalidateQueries({ queryKey: ["checkout"] });
  }, [data?.plan, request?.id, request?.status, client]);
  if (!request || request.status === "approved") return null;
  if (request.status === "pending") return <aside role="status" className="mb-4 border-l-4 border-primary bg-secondary p-3 text-sm">
    <b>Acesso temporário ao Plano {PLAN_LABEL[asPlan(request.plan)]}</b>
    <p className="mt-1">O teu comprovativo está em análise. Podes aprender enquanto aguardas a aprovação final do administrador.</p>
    <Link to="/planos" className="mt-2 inline-block font-semibold text-primary underline">Ver pagamento</Link>
  </aside>;
  return <aside role="alert" className="mb-4 border-l-4 border-destructive bg-destructive/10 p-3 text-sm">
    <b>Pagamento recusado pelo administrador</b>
    <p className="mt-1 break-words">Motivo: {request.rejection_reason || "Contacta o suporte para saber mais."}</p>
    <p className="mt-1">O acesso pago foi encerrado. O plano gratuito continua disponível.</p>
    <Button asChild variant="outline" className="mt-3 h-auto whitespace-normal"><a href={paymentSupportLink(request.id, request.rejection_reason)} target="_blank" rel="noopener noreferrer"><MessageCircle />Falar com o suporte no WhatsApp</a></Button>
  </aside>;
}