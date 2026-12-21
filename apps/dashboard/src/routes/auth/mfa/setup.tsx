import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AuthInput } from "@/components/auth-input";
import { GoogleAuth } from "@/components/google-auth";
import { BackupCodes } from "@/components/mfa/backup-codes";
import { MfaEnrollment } from "@/components/mfa/enrollment";
import { usePendingEnrollment } from "@/components/mfa/enrollment-context";
import { loginEmail } from "@/lib/auth/login";
import { signOut } from "@/lib/auth/logout";
import { mfaSettings } from "@/lib/auth/mfa/check";
import { removeMfa } from "@/lib/auth/mfa/remove";
import { manageMfa } from "@/lib/auth/mfa/setup";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/mfa/setup")({
  validateSearch: ({
    step,
    account,
  }): { step?: 1 | 2 | 3; account?: string } => ({
    account: typeof account === "string" ? account : undefined,
    step: step === 2 || step === 3 ? step : 1,
  }),
  loaderDeps: ({ search }) => ({ account: search.account }),
  loader: async ({ abortController, deps }) => {
    const settings = await mfaSettings({ signal: abortController.signal });
    if (deps.account && deps.account !== settings.userId) {
      throw redirect({ to: "/" });
    }
    return settings;
  },
  component: Setup,
});

function Setup() {
  const { enabled, policy, email, hasGoogle, hasPassword, fresh } =
    Route.useLoaderData();
  const { step = 1 } = Route.useSearch();
  const navigate = Route.useNavigate();
  const handoff = usePendingEnrollment();

  const [result, setResult] = useState<Awaited<
    ReturnType<typeof manageMfa>
  > | null>(() =>
    fresh &&
    !enabled &&
    policy !== "disabled" &&
    handoff.current?.email === email.toLowerCase()
      ? handoff.current.enrollment
      : null
  );

  const enrolling = result?.status === "mfa_verification_required";
  const reauthenticate =
    !enrolling &&
    (enabled || policy !== "disabled") &&
    (!fresh || result?.status === "session_too_old");
  const automatic =
    !(enabled || hasPassword || reauthenticate) &&
    policy !== "disabled" &&
    !result;
  const started = useRef(false);

  useEffect(() => {
    handoff.current = null;
    if (!automatic || started.current) {
      return;
    }
    started.current = true;
    manageMfa({ data: { action: "setup" } })
      .then((response) => {
        if (response.status === "failed") {
          setError(m[response.reason]());
        } else {
          setResult(response);
        }
      })
      .catch(() => setError(m["errors.failure"]()));
  }, [automatic, handoff]);

  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const required = !enabled && policy === "required";

  // A reload loses the in-memory secret and codes. Start fresh at the QR code.
  useEffect(() => {
    if (!enrolling && step !== 1) {
      void navigate({ search: { step: 1 }, replace: true });
    }
  }, [enrolling, navigate, step]);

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
          {reauthenticate && (
            <p className="text-sub mb-4">{m["mfa.reauthenticate"]()}</p>
          )}
          {reauthenticate && hasGoogle && (
            <GoogleAuth
              label={m["auth.google"]()}
              resumeMfa
              showDivider={hasPassword}
            />
          )}
          {enabled && <p>{m["mfa.active"]()}</p>}
        </>
      )}
      {enrolling ? (
        <MfaEnrollment
          codes={result.backupCodes}
          required={required}
          step={step}
          uri={result.totpURI}
        />
      ) : result?.status === "backup_codes_regenerated" ? (
        <>
          <BackupCodes codes={result.backupCodes} regenerated />
          <Link className="auth-primary" to="/">
            {m["mfa.next"]()}
          </Link>
        </>
      ) : !enabled && policy === "disabled" ? (
        <p>{m["mfa.disabled"]()}</p>
      ) : reauthenticate && !hasPassword ? null : (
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
              const code = enabled
                ? String(new FormData(form).get("code"))
                : undefined;
              const password = hasPassword
                ? String(new FormData(form).get("password"))
                : undefined;
              if (reauthenticate && password) {
                const login = await loginEmail({ data: { email, password } });
                if ("status" in login && login.status === "mfa_required") {
                  location.replace("/auth/mfa/verify?resume=true");
                  return;
                }
                if (
                  "error" in login ||
                  (login.status !== "authenticated" &&
                    login.status !== "mfa_setup_required")
                ) {
                  setError(m["errors.invalidLogin"]());
                  return;
                }
              }
              const response =
                action === "disable"
                  ? await removeMfa({ data: { password, code } })
                  : await manageMfa({ data: { action, password, code } });
              if (response?.status === "mfa_disabled") {
                location.replace("/");
                return;
              }
              form.reset();
              if (response.status === "failed") {
                setError(m[response.reason]());
              } else {
                setResult(response);
              }
            } catch {
              setError(m["errors.failure"]());
            } finally {
              setPending(false);
            }
          }}
        >
          {enabled && !reauthenticate && (
            <label className="grid gap-2 text-left" htmlFor="management-code">
              {m["mfa.enter"]()}
              <AuthInput
                autoComplete="one-time-code"
                id="management-code"
                inputMode="numeric"
                name="code"
                pattern="[0-9]{6}"
                required
              />
            </label>
          )}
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
