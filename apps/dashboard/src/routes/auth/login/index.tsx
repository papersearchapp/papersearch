import { createFileRoute, Link } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { useState } from "react";
import { loginSocial } from "@/lib/auth/login";
import { socialLoginEnabled } from "@/lib/auth/social";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/login/")({
  validateSearch: (search) => ({ failed: search.failed === true || undefined }),
  loader: ({ abortController }) =>
    socialLoginEnabled({ signal: abortController.signal }),
  component: Login,
});

function Login() {
  const showSocial = Route.useLoaderData();
  const { failed } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(Boolean(failed));
  async function start() {
    setBusy(true);
    setError(false);
    try {
      const result = await loginSocial();
      if (result.ok) {
        location.assign(result.value.url);
        return;
      }
    } catch {
      // Transport failures use the same localized fallback as an unavailable provider.
    }
    setError(true);
    setBusy(false);
  }
  return (
    <main className="auth-page">
      <section className="w-full max-w-100 text-center">
        <h1 className="auth-title">{m["auth.welcome"]()}</h1>

        {showSocial && (
          <>
            <div aria-busy={busy} className="grid gap-3">
              <button
                className="auth-method"
                disabled={busy}
                onClick={start}
                type="button"
              >
                <img alt="" src="/google.svg" />
                {m["auth.google"]()}
              </button>
            </div>
            {error && (
              <p className="text-error-text mt-4" role="alert">
                {m["auth.unavailable"]()}
              </p>
            )}
            <div className="text-sub before:bg-line after:bg-line my-6 flex items-center gap-4 before:h-px before:flex-1 after:h-px after:flex-1">
              {m["auth.or"]()}
            </div>
          </>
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
