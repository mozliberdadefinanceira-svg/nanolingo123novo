import { queryOptions } from "@tanstack/react-query";
import { getCheckout } from "@/lib/plans.functions";

export const checkoutQuery = queryOptions({
  queryKey: ["checkout"],
  queryFn: () => getCheckout(),
  staleTime: 0,
});
