import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { localAccountId, subscribeAccount } from "@/lib/local-account";

/** Query keys follow account identity so a shared device never shares another learner's code. */
export function useReferralCode() {
  const id = useSyncExternalStore(subscribeAccount, localAccountId, () => null);
  return useQuery({
    queryKey: ["referral-code", id],
    enabled: Boolean(id),
    staleTime: Infinity,
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase.from("profiles").select("referral_code").eq("id", id).maybeSingle();
      if (error) throw error;
      return data?.referral_code ?? null;
    },
  });
}