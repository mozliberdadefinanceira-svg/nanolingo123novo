import { useEffect, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { ArrowRight, HelpCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AudioInstruction } from "@/components/AudioInstruction";
import { pageGuide, guideSeen } from "@/lib/guidance";
import { readProgress, update } from "@/lib/progress";

export function FirstVisitGuide() {
  const path = useLocation({ select: (location) => location.pathname });
  const key = `page:${path.replace(/\/\d+(?:\.\d+)?/g, "/class")}`;
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [practice, setPractice] = useState(false);
  const steps = pageGuide(path);
  const current = steps[index];

  useEffect(() => {
    setIndex(0);
    const first = !(readProgress().guidesSeen ?? []).includes(key);
    setOpen(first);
  }, [key]);
  useEffect(() => {
    if (!open || practice) return;
    // Do not count a redirect or a presentation covered by another screen as a visit.
    const timer = setTimeout(() => update((q) => ({ ...q, guidesSeen: guideSeen(q.guidesSeen, key) })), 1000);
    return () => clearTimeout(timer);
  }, [open, practice, key]);
  useEffect(() => {
    const main = document.querySelector("main");
    if (!main) return;
    const sync = () => setPractice(!!main.querySelector('[data-step-type], [data-guided-practice], [aria-modal="true"]'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(main, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [path]);
  useEffect(() => {
    if (!open || practice || !current?.selector) return;
    const candidates = [...document.querySelectorAll<HTMLElement>(current.selector)];
    const target = candidates.find((element) => !element.closest("[data-first-guide]") && (!current.label || element.textContent?.includes(current.label)) && element.getClientRects().length > 0);
    target?.setAttribute("data-guidance-target", "true");
    return () => target?.removeAttribute("data-guidance-target");
  }, [open, practice, index, path]);

  const close = () => { setOpen(false); update((q) => ({ ...q, guidesSeen: guideSeen(q.guidesSeen, key) })); };
  if (practice) return null;
  if (!open || !current) return <div className="mb-2 flex justify-end"><Button variant="ghost" size="icon" aria-label="Reabrir guia desta tela" title="Reabrir guia desta tela" onClick={() => { setIndex(0); setOpen(true); }}><HelpCircle /></Button></div>;
  return <aside className="mb-4" data-first-guide aria-label="Primeiros passos">
    <div className="flex items-center justify-between gap-2 text-xs font-bold text-primary"><span>Vamos juntos · {index + 1}/{steps.length}</span><Button variant="ghost" size="icon" aria-label="Fechar apresentação" title="Fechar apresentação" onClick={close}><X /></Button></div>
    <AudioInstruction key={`${key}-${index}`} text={current.text} />
    <div className="flex justify-end"><Button variant="secondary" onClick={() => { if (index + 1 < steps.length) setIndex(index + 1); else close(); }}>{index + 1 < steps.length ? "Próximo passo" : "Entendi"}<ArrowRight /></Button></div>
  </aside>;
}