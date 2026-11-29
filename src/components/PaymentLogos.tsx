import type { Method } from "@/lib/plans";

/* Brand marks use each provider's own colours, which are intentionally outside the app theme. */
export function PaymentLogo({ method, className = "size-12" }: { method: Method; className?: string }) {
  if (method === "pix") return <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Pix">
    <rect width="48" height="48" rx="12" fill="#ffffff" />
    <g fill="#32BCAD" transform="translate(24 24) rotate(45)">
      <rect x="-13" y="-13" width="11" height="11" rx="3" /><rect x="2" y="-13" width="11" height="11" rx="3" />
      <rect x="-13" y="2" width="11" height="11" rx="3" /><rect x="2" y="2" width="11" height="11" rx="3" />
    </g></svg>;
  const mpesa = method === "mpesa";
  return <svg viewBox="0 0 48 48" className={className} role="img" aria-label={mpesa ? "M-Pesa" : "e-Mola"}>
    <rect width="48" height="48" rx="12" fill={mpesa ? "#E60000" : "#F7941D"} />
    <text x="24" y={mpesa ? 22 : 29} textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="900" fontSize={mpesa ? 13 : 12} fill="#ffffff">{mpesa ? "M-" : "e-Mola"}</text>
    {mpesa && <text x="24" y="36" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="900" fontSize="12" fill="#ffffff">PESA</text>}
  </svg>;
}
