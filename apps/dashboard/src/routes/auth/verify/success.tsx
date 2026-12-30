import { createFileRoute, Link } from "@tanstack/react-router";
import { requireAuthFeature } from "@/lib/auth/features";
import { verifyEmail } from "@/lib/auth/verify";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/verify/success")({
  beforeLoad: requireAuthFeature("verification"),
  validateSearch: ({ token }) => ({
    token: typeof token === "string" && token.trim() ? token : undefined,
  }),
  loaderDeps: ({ search }) => ({ token: search.token }),
  loader: async ({ deps: { token } }) => {
    if (!token) {
      return { status: "invalid_code" };
    }

    const result = await verifyEmail({ data: { token } });

    return { status: result.ok ? result.value.status : result.reason };
  },
  component: VerificationResult,
});

function VerificationResult() {
  const { status } = Route.useLoaderData();
  const verified = status === "verified";
  let failure = m["verification.invalid"]();
  if (status === "serviceUnavailable") {
    failure = m["errors.serviceUnavailable"]();
  }
  if (status === "tooManyAttempts") {
    failure = m["errors.tooManyAttempts"]();
  }

  return (
    <main className="auth-page">
      <section className="w-full max-w-100 text-center">
        <h1 className="auth-title mb-3">
          {verified ? (
            m["verification.done"]()
          ) : (
            <span className="text-error-text">{failure}</span>
          )}
        </h1>
        <p className="text-sub text-[16px] leading-6 text-balance">
          {verified ? m["verification.continue"]() : m["verification.retry"]()}
        </p>
        {verified ? (
          <Link
            className="auth-primary"
            search={{ failed: undefined }}
            to="/auth/login"
          >
            {m["auth.signin"]()}
          </Link>
        ) : (
          <Link className="auth-primary" to="/auth/verify">
            {m["verification.back"]()}
          </Link>
        )}
      </section>
    </main>
  );
}
