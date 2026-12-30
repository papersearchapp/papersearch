import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { requireAuthFeature } from "@/lib/auth/features";

export const Route = createFileRoute("/auth/mfa")({
  beforeLoad: async ({ location, abortController }) => {
    await requireAuthFeature("mfa")({ abortController });

    if (location.pathname.replace(/\/$/u, "") === "/auth/mfa") {
      throw redirect({ to: "/auth/mfa/setup", replace: true });
    }
  },
  component: MfaLayout,
});

function MfaLayout() {
  return (
    <main className="auth-page">
      <section className="w-full max-w-100 min-w-0 text-center">
        <Outlet />
      </section>
    </main>
  );
}
