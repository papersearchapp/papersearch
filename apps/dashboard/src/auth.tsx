import { Button, Input } from "@papersearch/ui";
import { ArrowRight, CircleAlert, MailCheck } from "lucide-react";
import type { SubmitEvent } from "react";
import { useState } from "react";
import { m } from "./paraglide/messages";
import { AuthError, call, message } from "./request";
export function Brand() {
  return (
    <strong className="brand">
      <img alt="" height="29" src="/icon.svg" width="29" />
      papersearch
    </strong>
  );
}
export function Login({ recovery }: { recovery: boolean }) {
  const token = new URLSearchParams(location.search).get("token");
  const [mode, set] = useState<"signin" | "signup" | "reset" | "forgot">(
    recovery && token ? "reset" : "signin"
  );
  const [status, notify] = useState("");
  const success = status === m.checkmail() || status === m.resetdone();

  function switchMode() {
    notify("");
    set(mode === "signin" ? "signup" : "signin");
  }
  const [busy, wait] = useState(false);
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim(),
      password = String(form.get("password"));
    wait(true);
    notify("");
    try {
      if (mode === "signin") {
        await call("auth/sign-in/email", { email, password });
        location.replace("/");
        return;
      }
      if (mode === "reset" && token) {
        await call("auth/reset-password", { token, newPassword: password });
        history.replaceState(null, "", "/");
        set("signin");
        notify(m.resetdone());
        return;
      }
      if (mode === "signup") {
        await call("auth/sign-up/email", {
          email,
          password,
          name: email.split("@")[0],
        });
        location.replace("/");
        return;
      }
      await call("auth/request-password-reset", {
        email,
        redirectTo: `${location.origin}/`,
      });
      notify(m.checkmail());
    } catch (e) {
      if (
        mode === "signup" &&
        e instanceof AuthError &&
        e.reason === "accountExists"
      ) {
        set("signin");
      }
      notify(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <main className="gate">
      <section className="login">
        <Brand />
        <div aria-hidden="true" className="papers">
          <div />
          <div />
          <div>
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <img alt="" src="/icon.svg" width="58" />
        </div>
        <h1>
          {mode === "signin"
            ? m.welcome()
            : mode === "signup"
              ? m.signup()
              : m.reset()}
        </h1>
        <form onInput={() => notify("")} onSubmit={submit}>
          {mode !== "reset" && (
            <label>
              {m.email()}
              <Input
                autoComplete="email"
                name="email"
                placeholder="name@example.com"
                required
                type="email"
              />
            </label>
          )}
          {mode !== "forgot" && (
            <label>
              {m.password()}
              <Input
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                maxLength={128}
                minLength={12}
                name="password"
                placeholder={mode === "signin" ? "••••••••••" : m.min()}
                required
                type="password"
              />
            </label>
          )}
          {status && (
            <p
              className={success ? "feedback success" : "feedback error"}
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
          <Button disabled={busy} type="submit" variant="default">
            {mode === "forgot" ? m.reset() : m[mode]()}
            <ArrowRight />
          </Button>
        </form>
        <footer>
          <Button onClick={switchMode}>
            {mode === "signin" ? m.signup() : m.signin()}
          </Button>
          {recovery && mode === "signin" && (
            <Button
              onClick={() => {
                notify("");
                set("forgot");
              }}
            >
              {m.forgot()}
            </Button>
          )}
        </footer>
      </section>
    </main>
  );
}
