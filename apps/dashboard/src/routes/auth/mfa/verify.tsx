import { createFileRoute, Link } from "@tanstack/react-router";
import { MfaForm } from "@/components/mfa/verification-form";
import { m } from "@/paraglide/messages";
export const Route = createFileRoute("/auth/mfa/verify")({
  validateSearch: ({ resume }): { resume?: boolean } => ({
    resume: typeof resume === "boolean" ? resume : undefined,
  }),
  component: Verify,
});
function Verify() {
  return (
    <>
      <h1 className="auth-title">{m["mfa.title"]()}</h1>
      <MfaForm login resume={Route.useSearch().resume} />
      <Link
        className="text-sub mt-5 inline-block"
        search={{ failed: undefined }}
        to="/auth/login"
      >
        {m["auth.signin"]()}
      </Link>
    </>
  );
}
