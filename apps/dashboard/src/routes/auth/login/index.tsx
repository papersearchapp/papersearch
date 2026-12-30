import { createFileRoute, Link } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { SocialAuth } from "@/components/social-auth";
import { socialProviders } from "@/lib/auth/social";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/login/")({
  validateSearch: (search) => ({ failed: search.failed === true || undefined }),
  loader: ({ abortController }) =>
    socialProviders({ signal: abortController.signal }),
  component: Login,
});

function Login() {
  const providers = Route.useLoaderData();
  const { failed } = Route.useSearch();
  return (
    <main className="auth-page">
      <section className="w-full max-w-100 text-center">
        <h1 className="auth-title">{m["auth.welcome"]()}</h1>

        {providers.length > 0 && (
          <SocialAuth callbackFailed={failed} providers={providers} />
        )}
        <Link
          className="auth-method border-line hover:bg-ink/5 border bg-transparent"
          to="/auth/login/email"
        >
          <Mail aria-hidden="true" />
          {m["auth.continueWithEmail"]()}
        </Link>

        <div className="mt-8 text-[15px]">
          <Link
            className="font-normal underline-offset-4 hover:underline"
            to="/auth/register"
          >
            {m["auth.signup"]()}
          </Link>
        </div>
      </section>
    </main>
  );
}
