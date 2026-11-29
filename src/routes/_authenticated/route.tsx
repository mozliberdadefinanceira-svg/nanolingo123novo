import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { signedInUserId } from "@/lib/cloud-sync";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    if (!(await signedInUserId())) throw redirect({ to: "/auth" });
  },
  component: () => <Outlet />,
});
