import { createFileRoute, Link } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { socialLoginEnabled } from "@/lib/auth/social";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/register/")({
  loader: ({ abortController }) =>
    socialLoginEnabled({ signal: abortController.signal }),
  component: Register,
});

function Register() {
  const showSocial = Route.useLoaderData();
  return (
    <main className="auth-page">
      <section className="w-full max-w-100 text-center">
        <h1 className="auth-title">{m["auth.signup"]()}</h1>

        {showSocial && (
          <>
            <div className="grid gap-3">
              <button className="auth-method" type="button">
                <img alt="" src="/google.svg" />
                {m["register.google"]()}
              </button>
            </div>

            <div className="text-sub before:bg-line after:bg-line my-6 flex items-center gap-4 before:h-px before:flex-1 after:h-px after:flex-1">
              {m["auth.or"]()}
            </div>
          </>
        )}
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
