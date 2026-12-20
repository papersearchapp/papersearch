import { createFileRoute, Link } from "@tanstack/react-router";
import { verifyEmail } from "@/lib/auth/verify";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/verify/success")({
  validateSearch: ({ token }) => ({
    token: typeof token === "string" && token.trim() ? token : undefined,
  }),
  loaderDeps: ({ search }) => ({ token: search.token }),
  loader: async ({ deps: { token } }) => ({
    verified: token ? (await verifyEmail({ data: { token } })).success : false,
  }),
  component: VerificationResult,
});

function VerificationResult() {
  const { verified } = Route.useLoaderData();

  return (
    <main className="auth-page">
      <section className="w-full max-w-100 text-center">
        <h1 className="auth-title mb-3">
          {verified ? (
            m["verification.done"]()
          ) : (
            <span className="text-error-text">
              {m["verification.invalid"]()}
            </span>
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
