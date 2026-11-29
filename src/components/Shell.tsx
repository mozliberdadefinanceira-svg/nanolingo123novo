import { Link } from "@tanstack/react-router";
import { Home, MessageCircle, Gamepad2, Package, Settings } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { FirstVisitGuide } from "@/components/FirstVisitGuide";
import { AdminLink } from "@/components/AdminLink";
import { PaymentNotice } from "@/components/PaymentNotice";

export function Shell({ children, nav = true, fullScreen = false }: { children: ReactNode; nav?: boolean; fullScreen?: boolean }) {
  const [missingVoice, setMissingVoice] = useState(false);
  useEffect(() => {
    const onVoice = (event: Event) => {
      if (event instanceof CustomEvent) setMissingVoice(event.detail === false);
    };
    window.addEventListener("nanolingo:portuguese-voice", onVoice);
    return () => window.removeEventListener("nanolingo:portuguese-voice", onVoice);
  }, []);
  const item = "flex flex-col items-center gap-0.5 text-xs font-semibold text-muted-foreground [&.active]:text-primary";
  return (
    <div className={fullScreen ? "mx-auto flex h-dvh max-h-dvh max-w-md flex-col overflow-hidden bg-background" : "mx-auto flex min-h-screen max-w-md flex-col bg-background"}>
      <main className={fullScreen ? "flex min-h-0 flex-1 flex-col px-4 pb-3 pt-3" : "flex flex-1 flex-col px-5 pb-24 pt-6"}>
        {missingVoice && <p role="alert" className="mb-4 border-l-4 border-primary bg-secondary p-3 text-sm text-secondary-foreground">Não encontrei uma voz portuguesa neste aparelho. Nas definições de voz do aparelho, ativa português (Portugal ou Brasil) e depois toca em Ouvir novamente. Podes continuar com as mensagens na tela.</p>}
        {nav && <AdminLink />}
        <FirstVisitGuide /><PaymentNotice />{children}
      </main>
      {nav && (
        <nav className="fixed inset-x-0 bottom-0 mx-auto flex max-w-md justify-around border-t border-border bg-card/95 py-3 backdrop-blur">
          <Link to="/" className={item} activeOptions={{ exact: true }}><Home className="h-6 w-6" />Início</Link>
          <Link to="/dialogos" className={item}><MessageCircle className="h-6 w-6" />Diálogos</Link>
          <Link to="/jogos" className={item}><Gamepad2 className="h-6 w-6" />Jogos</Link>
          <Link to="/coisas" className={item}><Package className="h-6 w-6" />Minhas Coisas</Link>
          <Link to="/definicoes" className={item}><Settings className="h-6 w-6" />Definições</Link>
        </nav>
      )}
    </div>
  );
}

export function Dot({ s }: { s?: "green" | "yellow" | "red" | undefined }) {
  return <span>{s === "green" ? "🟢" : s === "red" ? "🔴" : s === "yellow" ? "🟡" : "⚪"}</span>;
}
