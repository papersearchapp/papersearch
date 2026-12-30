import { Button, Input } from "@pilot/ui";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowRight, CircleAlert, MailCheck } from "lucide-react";
import { useState } from "react";
import { requireAuthFeature } from "@/lib/auth/features";
import { requestPasswordReset, resetPassword } from "@/lib/auth/recovery";
import { message, unwrap } from "@/lib/result";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/recovery")({
  beforeLoad: requireAuthFeature("recovery"),
  validateSearch: (search) => ({
    token: typeof search.token === "string" ? search.token : undefined,
  }),
  component: Recovery,
});

function Recovery() {
  const { token } = Route.useSearch();
  const [status, notify] = useState("");
  const success = status === m["auth.checkmail"]();

  function switchMode() {
    notify("");
    location.assign("/auth/login");
  }

  const submit = useMutation({
    mutationFn: async (form: FormData) => {
      if (token) {
        await resetPassword({
          data: { token, newPassword: String(form.get("password")) },
        }).then(unwrap);
      } else {
        await requestPasswordReset({
          data: { email: String(form.get("email")).trim() },
        }).then(unwrap);
      }
    },
    onMutate: () => notify(""),
    onSuccess: () => {
      if (token) {
        location.replace("/auth/login/email");
      } else {
        notify(m["auth.checkmail"]());
      }
    },
    onError: (error) => notify(message(error)),
    // Release the submitted credentials as soon as the request finishes.
    onSettled: () => {
      submit.reset();
    },
  });

  return (
    <main className="auth-page">
      <section className="grid w-full max-w-[355px] gap-4">
        <h1>{m["auth.reset"]()}</h1>
        <form
          className="grid gap-4"
          onInput={() => notify("")}
          onSubmit={(event) => {
            event.preventDefault();
            submit.mutate(new FormData(event.currentTarget));
          }}
        >
          {!token && (
            <label>
              {m["auth.email"]()}
              <Input
                autoComplete="email"
                className="mt-[7px]"
                name="email"
                placeholder="name@example.com"
                required
                type="email"
              />
            </label>
          )}
          {token && (
            <label>
              {m["auth.password"]()}
              <Input
                autoComplete="new-password"
                className="mt-[7px]"
                maxLength={128}
                minLength={12}
                name="password"
                placeholder={m["auth.min"]()}
                required
                type="password"
              />
            </label>
          )}
          {status && (
            <p
              className={
                success
                  ? "bg-success-bg text-success-text flex gap-2 rounded-lg p-3 text-sm"
                  : "border-error-border bg-error-bg text-error-text flex gap-2 rounded-lg border p-3 text-sm"
              }
              role={success ? "status" : "alert"}
            >
              {success ? (
                <MailCheck aria-hidden="true" />
              ) : (
                <CircleAlert aria-hidden="true" />
              )}
              {status}
            </p>
          )}
          <Button disabled={submit.isPending} type="submit" variant="default">
            {m["auth.reset"]()}
            <ArrowRight />
          </Button>
        </form>
        <footer>
          <Button disabled={submit.isPending} onClick={switchMode}>
            {m["auth.signin"]()}
          </Button>
        </footer>
      </section>
    </main>
  );
}
