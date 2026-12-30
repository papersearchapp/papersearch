import { createFileRoute, Link } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { SocialAuth } from "@/components/social-auth";
import { socialProviders } from "@/lib/auth/social";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/register/")({
  loader: ({ abortController }) =>
    socialProviders({ signal: abortController.signal }),
  component: Register,
});

function Register() {
  const providers = Route.useLoaderData();
  return (
    <main className="auth-page">
      <section className="w-full max-w-100 text-center">
        <h1 className="auth-title">{m["auth.signup"]()}</h1>

        {providers.length > 0 && <SocialAuth providers={providers} register />}
        <Link
          className="auth-method border-line hover:bg-ink/5 border bg-transparent"
          to="/auth/register/email"
        >
          <Mail aria-hidden="true" />
          {m["register.email"]()}
        </Link>

        <div className="mt-8 text-[15px]">
          <span className="text-sub">{m["auth.hasAccount"]()}</span>{" "}
          <Link
            className="font-medium underline-offset-4 hover:underline"
            search={{ failed: undefined }}
            to="/auth/login"
          >
            {m["auth.signin"]()}
          </Link>
        </div>
      </section>
    </main>
  );
}
