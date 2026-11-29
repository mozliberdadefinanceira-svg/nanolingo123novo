import { useEffect, useState } from "react";

const COLORS = ["var(--primary)", "var(--accent)", "var(--success)", "#f472b6", "#60a5fa", "#facc15"];
type Piece = { left: number; delay: number; dur: number; color: string; size: number; rot: number; round: boolean };

/** Full-screen confetti burst; pieces are generated on the client only to avoid hydration mismatch. */
export function Confetti({ count = 80 }: { count?: number }) {
  const [pieces, setPieces] = useState<Piece[]>([]);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    setPieces(Array.from({ length: count }, (_, i) => ({
      left: Math.random() * 100, delay: Math.random() * 0.6, dur: 2.2 + Math.random() * 1.8,
      color: COLORS[i % COLORS.length] ?? "#facc15", size: 6 + Math.random() * 8, rot: Math.random() * 360, round: i % 3 === 0,
    })));
  }, [count]);
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pieces.map((p, i) => (
        <span key={i} className="confetti-piece" style={{ left: `${p.left}%`, width: p.size, height: p.size * (p.round ? 1 : 0.45), background: p.color, borderRadius: p.round ? "9999px" : "2px", animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, transform: `rotate(${p.rot}deg)` }} />
      ))}
    </div>
  );
}
