import { MessageCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useReferralCode } from "@/hooks/use-referral-code";
import { useProgress } from "@/lib/progress";
import { progressShareMessage, whatsappShareLink } from "@/lib/whatsapp-share";

export function WhatsAppShare({ achievement, compact = false }: { achievement?: string; compact?: boolean }) {
  const p = useProgress();
  const { data: code, isError, refetch } = useReferralCode();
  const label = "Partilhar progresso no WhatsApp";
  if (!code) return (
    <Button variant="outline" size={compact ? "icon" : "default"}
      disabled={!isError} onClick={() => void refetch()}
      title={isError ? "Tentar carregar o convite novamente" : "A preparar o convite…"}
      aria-label={isError ? "Tentar carregar o convite novamente" : label}>
      {isError ? <RotateCcw /> : <MessageCircle />}
      {!compact && (isError ? "Tentar carregar convite" : "A preparar WhatsApp…")}
    </Button>
  );
  const message = progressShareMessage({ streakDays: p.streakDays, xp: p.xp, code, ...(achievement ? { achievement } : {}) });
  return (
    <Button asChild variant="outline" size={compact ? "icon" : "default"} className={compact ? "shrink-0" : "h-auto max-w-full whitespace-normal py-3"}>
      <a href={whatsappShareLink(message)} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}>
        <MessageCircle />{!compact && "Partilhar no WhatsApp"}
      </a>
    </Button>
  );
}