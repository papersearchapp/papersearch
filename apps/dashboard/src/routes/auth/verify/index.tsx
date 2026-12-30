import { createFileRoute, Link } from "@tanstack/react-router";
import { requireAuthFeature } from "@/lib/auth/features";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/verify/")({
  beforeLoad: requireAuthFeature("verification"),
  component: CheckInbox,
});

function CheckInbox() {
  return (
    <main className="auth-page">
      <section className="w-full max-w-100 text-center">
        <h1 className="auth-title mb-3">{m["verification.inbox"]()}</h1>
        <p className="text-sub text-[16px] leading-6 text-balance">
          {m["auth.checkmail"]()}
        </p>
        <Link
          className="text-sub hover:text-ink mt-6 inline-block"
          to="/auth/register/email"
        >
          {m["verification.change"]()}
        </Link>
      </section>
    </main>
  );
}
