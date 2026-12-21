import { createFileRoute, Link } from "@tanstack/react-router";
import { MfaForm } from "@/components/mfa/verification-form";
import { m } from "@/paraglide/messages";
export const Route = createFileRoute("/auth/mfa/verify")({ component: Verify });
function Verify() {
  return (
    <>
      <h1 className="auth-title">{m["mfa.title"]()}</h1>
      <MfaForm login />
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
