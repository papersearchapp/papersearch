import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { credentials } from "@/lib/auth/credentials";
import { loginEmail } from "@/lib/auth/login";
import { getSession } from "@/lib/auth/session";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/login/email")({
  // Recovery is optional. Keep the form usable if session lookup fails.
  loader: ({ abortController }) =>
    getSession({ signal: abortController.signal }).then(
      (session) => session.recovery,
      () => false
    ),
  component: EmailLogin,
});

function EmailLogin() {
  const recovery = Route.useLoaderData();
  const [visible, toggle] = useState(false);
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
                    <div className="relative">
                      <input
                        aria-describedby={invalid ? `${name}-error` : undefined}
                        aria-invalid={invalid}
                        autoComplete={password ? "current-password" : "email"}
                        className="bg-ink/6 aria-invalid:border-error-border h-14 w-full rounded-full border border-transparent px-5 pr-14 text-[16px]"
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
                        type={
                          password ? (visible ? "text" : "password") : "email"
                        }
                        value={field.state.value}
                      />
                      {password && (
                        <button
                          aria-label={
                            visible ? m["auth.hide"]() : m["auth.show"]()
                          }
                          className="text-sub hover:text-ink absolute inset-y-0 right-1 my-auto grid size-12 place-items-center rounded-full"
                          onClick={() => toggle(!visible)}
                          type="button"
                        >
                          {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                        </button>
                      )}
                    </div>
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
              href="/?mode=forgot"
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
