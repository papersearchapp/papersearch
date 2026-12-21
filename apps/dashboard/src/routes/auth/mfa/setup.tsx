import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AuthInput } from "@/components/auth-input";
import { BackupCodes } from "@/components/mfa/backup-codes";
import { MfaEnrollment } from "@/components/mfa/enrollment";
import { usePendingEnrollment } from "@/components/mfa/enrollment-context";
import { signOut } from "@/lib/auth/functions";
import { mfaSettings } from "@/lib/auth/mfa/check";
import { removeMfa } from "@/lib/auth/mfa/remove";
import { manageMfa } from "@/lib/auth/mfa/setup";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/mfa/setup")({
  loader: ({ abortController }) =>
    mfaSettings({ signal: abortController.signal }),
  component: Setup,
});

function Setup() {
  const { enabled, policy, email, hasPassword } = Route.useLoaderData();
  const handoff = usePendingEnrollment();
  const [result, setResult] = useState<Awaited<ReturnType<typeof manageMfa>>>(
    () =>
      !enabled &&
      policy !== "disabled" &&
      handoff.current?.email === email.toLowerCase()
        ? handoff.current.enrollment
        : null
  );
  const automatic =
    !(enabled || hasPassword) && policy !== "disabled" && !result;
  const started = useRef(false);
  useEffect(() => {
    handoff.current = null;
    if (!automatic || started.current) {
      return;
    }
    started.current = true;
    manageMfa({ data: { action: "setup" } })
      .then((response) => {
        if (response) {
          setResult(response);
        } else {
          setError(m["errors.failure"]());
        }
      })
      .catch(() => setError(m["errors.failure"]()));
  }, [automatic, handoff]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const required = !enabled && policy === "required";
  const enrolling = result?.status === "mfa_verification_required";
  if (automatic && !error) {
    return <p role="status">{m["mfa.loading"]()}</p>;
  }
  return (
    <>
      {!enrolling && (
        <>
          <h1 className="auth-title">
            {enabled ? m["mfa.title"]() : m["mfa.setup"]()}
          </h1>
          <p className="text-sub mb-4 break-all">{email}</p>
          {enabled && <p>{m["mfa.active"]()}</p>}
        </>
      )}
      {enrolling ? (
        <MfaEnrollment
          codes={result.backupCodes}
          required={required}
          uri={result.totpURI}
        />
      ) : result ? (
        <>
          <BackupCodes codes={result.backupCodes} regenerated />
          <Link className="auth-primary" to="/">
            {m["mfa.next"]()}
          </Link>
        </>
      ) : !enabled && policy === "disabled" ? (
        <p>{m["mfa.disabled"]()}</p>
      ) : (
        <form
          className="grid gap-4"
          onInput={() => setError("")}
          onSubmit={async (event) => {
            event.preventDefault();
            if (pending) {
              return;
            }
            const form = event.currentTarget;
            const action =
              event.nativeEvent instanceof SubmitEvent &&
              event.nativeEvent.submitter?.id === "disable"
                ? "disable"
                : enabled
                  ? "regenerate"
                  : "setup";
            setPending(true);
            setError("");
            try {
              const password = hasPassword
                ? String(new FormData(form).get("password"))
                : undefined;
              const response =
                action === "disable"
                  ? await removeMfa({ data: { password } })
                  : await manageMfa({ data: { action, password } });
              if (response?.status === "mfa_disabled") {
                location.replace("/");
                return;
              }
              if (response) {
                form.reset();
                setResult(response);
              } else {
                setError(m["errors.failure"]());
              }
            } catch {
              setError(m["errors.failure"]());
            }
            setPending(false);
          }}
        >
          {hasPassword && (
            <div className="grid gap-2 text-left">
              <label className="pl-4 font-normal" htmlFor="password">
                {m["auth.password"]()}
              </label>
              <AuthInput
                aria-invalid={Boolean(error)}
                autoComplete="current-password"
                id="password"
                name="password"
                placeholder={m["auth.passwordPlaceholder"]()}
                required
                type="password"
              />
            </div>
          )}
          <button
            className="auth-primary mt-0"
            disabled={pending}
            type="submit"
          >
            {enabled ? m["mfa.regenerate"]() : m["mfa.next"]()}
          </button>
          {enabled && policy !== "required" && (
            <button
              className="text-error-text"
              disabled={pending}
              id="disable"
              type="submit"
            >
              {m["mfa.disable"]()}
            </button>
          )}
        </form>
      )}
      {error && (
        <p className="text-error-text mt-3" role="alert">
          {error}
        </p>
      )}
      {required ? (
        <button
          className="text-sub mt-5"
          onClick={async () => {
            if ((await signOut()).ok) {
              location.replace("/auth/login");
            } else {
              setError(m["errors.failure"]());
            }
          }}
          type="button"
        >
          {m["auth.signout"]()}
        </button>
      ) : (
        !enrolling && (
          <Link className="text-sub mt-5 inline-block" to="/">
            {m["mfa.goBack"]()}
          </Link>
        )
      )}
    </>
  );
}
