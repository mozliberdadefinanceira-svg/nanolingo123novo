import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { getAdminStatus } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { useSyncExternalStore } from "react";
import { localAccountId, subscribeAccount } from "@/lib/local-account";

export function AdminLink() {
  const userId = useSyncExternalStore(subscribeAccount, localAccountId, () => null);
  const { data } = useQuery({ queryKey: ["admin-status", userId], queryFn: () => getAdminStatus(), enabled: !!userId, staleTime: 0, retry: false });
  if (data !== true) return null;
  return <Button asChild variant="outline" className="mb-4 w-full border-primary text-primary"><Link to="/administracao"><ShieldCheck />Painel de administração</Link></Button>;
}
