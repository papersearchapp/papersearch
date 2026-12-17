import { Button, Input } from "@papersearch/ui";
import { useMutation } from "@tanstack/react-query";
import { ArrowRight, CircleAlert, MailCheck } from "lucide-react";

import { useState } from "react";
import {
  requestPasswordReset,
  resetPassword,
  signIn,
  signUp,
} from "../lib/auth/functions";
import { message, RequestFailed, unwrap } from "../lib/result";
import { m } from "../paraglide/messages";

export function Brand() {
  return (
    <strong className="flex items-center gap-2 text-[20px] font-[680] tracking-[-1px]">
      <img alt="" height="29" src="/icon.svg" width="29" />
      papersearch
    </strong>
  );
}

export function Login({ recovery }: { recovery: boolean }) {
  const params = new URLSearchParams(location.search);
  const token = params.get("token");
  const initialMode = params.get("mode") === "signup" ? "signup" : "signin";
  const [mode, set] = useState<"signin" | "signup" | "reset" | "forgot">(
    recovery && token ? "reset" : initialMode
  );

  const [status, notify] = useState("");
  const success = status === m.checkmail() || status === m.resetdone();

  function switchMode() {
    notify("");
    set(mode === "signin" ? "signup" : "signin");
  }

  const submit = useMutation({
    mutationFn: async (form: FormData) => {
      const email = String(form.get("email")).trim();
      const password = String(form.get("password"));

      switch (mode) {
        case "signin":
          await signIn({ data: { email, password } }).then(unwrap);
          return;
        case "signup":
          await signUp({ data: { email, password } }).then(unwrap);
          return;
        case "reset":
          await resetPassword({
            data: { token: token ?? "", newPassword: password },
          }).then(unwrap);
          return;
        case "forgot":
          await requestPasswordReset({ data: { email } }).then(unwrap);
          return;
        default:
          throw new Error(m.failure());
      }
    },
    onMutate: () => notify(""),
    onSuccess: () => {
      if (mode === "reset") {
        history.replaceState(null, "", "/");
        set("signin");
        notify(m.resetdone());
      } else if (mode === "forgot") {
        notify(m.checkmail());
      } else {
        location.reload();
      }
    },
    onError: (error) => {
      if (error instanceof RequestFailed && error.reason === "accountExists") {
        set("signin");
      }
      notify(message(error));
    },
    // Release the submitted credentials as soon as the request finishes.
    onSettled: () => {
      submit.reset();
    },
  });

  return (
    <main className="grid min-h-dvh place-items-center bg-[radial-gradient(ellipse_at_50%_24%,color-mix(in_srgb,var(--brand)_6%,var(--bg)),var(--bg)_60%)] px-3 py-[46px] max-[995px]:pt-[90px] [@media(max-height:760px)]:py-[26px]">
      <section className="w-full max-w-[355px] text-center [&_footer_button]:px-1 [&_footer_button]:font-[550] [&_footer_button]:underline [&_footer_button]:underline-offset-4 [&>strong]:justify-center [@media(max-height:760px)]:[&_form]:gap-[14px]">
        <Brand />
        <div
          aria-hidden="true"
          className="relative mx-auto mt-[50px] mb-7 h-[104px] w-[100px] [&>div]:absolute [&>div]:top-[3px] [&>div]:left-[11px] [&>div]:h-[99px] [&>div]:w-[78px] [&>div]:rounded-lg [&>div]:border [&>div]:border-black/5 [&>div]:p-3 [&>div]:shadow-[0_9px_24px_#44241314,0_1px_3px_#44241324] [@media(max-height:760px)]:my-4 [@media(max-height:760px)]:scale-75"
        >
          <div className="-translate-x-2 -rotate-[17deg] bg-white" />
          <div className="translate-x-[10px] rotate-[15deg] bg-[#ffd3bf]" />
          <div className="-rotate-[4deg] bg-white [&_i]:my-[5px] [&_i]:block [&_i]:h-[3px] [&_i]:rounded-sm [&_i]:bg-[#e6e4df] [&_i:first-child]:mb-3 [&_i:first-child]:h-[6px] [&_i:first-child]:w-3/5 [&_i:first-child]:bg-[#c8c6c1]">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <img
            alt=""
            className="absolute -right-4 -bottom-[6px] rotate-[9deg] drop-shadow-md"
            src="/icon.svg"
            width="58"
          />
        </div>
        <h1>
          {mode === "signin"
            ? m.welcome()
            : mode === "signup"
              ? m.signup()
              : m.reset()}
        </h1>
        <form
          onInput={() => notify("")}
          onSubmit={(event) => {
            event.preventDefault();
            submit.mutate(new FormData(event.currentTarget));
          }}
        >
          {mode !== "reset" && (
            <label>
              {m.email()}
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
          {mode !== "forgot" && (
            <label>
              {m.password()}
              <Input
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                className="mt-[7px]"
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
            {mode === "forgot" ? m.reset() : m[mode]()}
            <ArrowRight />
          </Button>
        </form>
        <footer>
          <Button disabled={submit.isPending} onClick={switchMode}>
            {mode === "signin" ? m.signup() : m.signin()}
          </Button>
          {recovery && mode === "signin" && (
            <Button
              disabled={submit.isPending}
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
