import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/auth/mfa")({
  beforeLoad: ({ location }) => {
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
