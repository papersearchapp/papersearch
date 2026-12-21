import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { AuthInput } from "@/components/auth-input";
import { useStartEnrollment } from "@/components/mfa/enrollment-context";
import { credentials } from "@/lib/auth/credentials";
import { loginEmail } from "@/lib/auth/login";
import { recoveryEnabled } from "@/lib/auth/session";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/login/email")({
  // Recovery is optional. Keep the form usable if session lookup fails.
  loader: ({ abortController }) =>
    recoveryEnabled({ signal: abortController.signal }).catch(() => false),
  component: EmailLogin,
});

function EmailLogin() {
  const recovery = Route.useLoaderData();
  const startEnrollment = useStartEnrollment();
  const [error, setError] = useState("");
  const form = useForm({
    defaultValues: { email: "", password: "" },
    validators: { onSubmit: credentials },
    onSubmit: async ({ value }) => {
      setError("");
      try {
        const result = await loginEmail({ data: value });
        if ("error" in result) {
          setError(m["errors.invalidLogin"]());
        } else if (result.status === "email_verification_required") {
          location.replace("/auth/verify");
        } else if (result.status === "mfa_required") {
          location.replace("/auth/mfa/verify");
        } else if (result.status === "mfa_setup_required") {
          await startEnrollment(value);
        } else if (result.status === "authenticated") {
          location.replace("/");
        } else {
          setError(m["auth.incomplete"]());
        }
      } catch {
        setError(m["errors.failure"]());
      }
    },
  });

  return (
    <main className="auth-page">
      <section className="w-full max-w-100 text-center">
        <h1 className="auth-title">{m["auth.continueWithEmail"]()}</h1>

        <form
          className="grid gap-4 text-left"
          noValidate
          onInput={() => setError("")}
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          {(["email", "password"] as const).map((name) => (
            <form.Field key={name} name={name}>
              {(field) => {
                const invalid = field.state.meta.errors.length > 0;
                const password = name === "password";
                return (
                  <div>
                    <label
                      className="mb-2 block pl-4 font-normal"
                      htmlFor={name}
                    >
                      {m[`auth.${name}`]()}
                    </label>
                    <AuthInput
                      aria-describedby={invalid ? `${name}-error` : undefined}
                      aria-invalid={invalid}
                      autoComplete={password ? "current-password" : "email"}
                      id={name}
                      name={name}
                      onBlur={field.handleBlur}
                      onChange={(event) =>
                        field.handleChange(event.target.value)
                      }
                      placeholder={
                        password
                          ? m["auth.passwordPlaceholder"]()
                          : m["auth.emailPlaceholder"]()
                      }
                      required
                      type={name}
                      value={field.state.value}
                    />
                    {invalid && (
                      <p
                        className="text-error-text mt-2 pl-4"
                        id={`${name}-error`}
                        role="alert"
                      >
                        {password
                          ? m["errors.passwordLength"]()
                          : m["errors.invalidEmail"]()}
                      </p>
                    )}
                  </div>
                );
              }}
            </form.Field>
          ))}
          {recovery && (
            <a
              className="justify-self-end hover:underline"
              href="/auth/recovery"
            >
              {m["auth.forgot"]()}
            </a>
          )}
          {error && (
            <p className="text-error-text text-center" role="alert">
              {error}
            </p>
          )}
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(pending) => (
              <button
                className="bg-ink text-surface mt-2 h-14 rounded-full text-[16px] font-medium transition-opacity hover:opacity-85"
                disabled={pending}
                type="submit"
              >
                {pending ? m["auth.pending"]() : m["auth.signin"]()}
              </button>
            )}
          </form.Subscribe>
        </form>
        <Link
          className="text-sub hover:text-ink mt-3 inline-flex items-center gap-2"
          search={{ failed: undefined }}
          to="/auth/login"
        >
          <ArrowLeft size={16} />
          {m["auth.back"]()}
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
