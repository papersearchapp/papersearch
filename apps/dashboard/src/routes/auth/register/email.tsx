import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { AuthInput } from "@/components/auth-input";
import { useStartEnrollment } from "@/components/mfa/enrollment-context";
import { registration } from "@/lib/auth/credentials";
import { registerEmail } from "@/lib/auth/register";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/auth/register/email")({
  component: Register,
});

function Register() {
  const startEnrollment = useStartEnrollment();
  const [error, setError] = useState("");
  const [checkMail, setCheckMail] = useState(false);

  const form = useForm({
    defaultValues: { name: "", email: "", password: "" },
    validators: { onSubmit: registration },
    onSubmit: async ({ value }) => {
      setError("");
      try {
        const result = await registerEmail({ data: value });
        console.log(result);
        if ("error" in result) {
          setError(m["errors.failure"]());
        } else if (result.status === "email_verification_required") {
          setCheckMail(true);
        } else if (result.status === "mfa_setup_required") {
          await startEnrollment(value);
        } else {
          location.replace("/");
        }
      } catch {
        setError(m["errors.failure"]());
      }
    },
  });

  const errors = {
    name: m["errors.invalidName"](),
    email: m["errors.invalidEmail"](),
    password: m["errors.passwordLength"](),
  };

  const placeholders = {
    name: m["auth.namePlaceholder"](),
    email: m["auth.emailPlaceholder"](),
    password: m["auth.min"](),
  };

  return (
    <main className="auth-page">
      <section className="w-full max-w-100 text-center">
        <h1 className="auth-title">{m["register.email"]()}</h1>

        {checkMail ? (
          <p role="status">{m["auth.checkmail"]()}</p>
        ) : (
          <form
            className="grid gap-4 text-left"
            noValidate
            onInput={() => setError("")}
            onSubmit={(event) => {
              event.preventDefault();
              void form.handleSubmit();
            }}
          >
            {(["name", "email", "password"] as const).map((name) => (
              <form.Field key={name} name={name}>
                {(field) => {
                  const invalid = field.state.meta.errors.length > 0;
                  return (
                    <div className="grid gap-2">
                      <label className="pl-4 font-normal" htmlFor={name}>
                        {m[`auth.${name}`]()}
                      </label>
                      <AuthInput
                        aria-describedby={invalid ? `${name}-error` : undefined}
                        aria-invalid={invalid}
                        autoComplete={
                          name === "password" ? "new-password" : name
                        }
                        id={name}
                        name={name}
                        onBlur={field.handleBlur}
                        onChange={(event) =>
                          field.handleChange(event.target.value)
                        }
                        placeholder={placeholders[name]}
                        required
                        type={name === "name" ? "text" : name}
                        value={field.state.value}
                      />
                      {invalid && (
                        <p
                          className="text-error-text pl-4"
                          id={`${name}-error`}
                          role="alert"
                        >
                          {errors[name]}
                        </p>
                      )}
                    </div>
                  );
                }}
              </form.Field>
            ))}
            {error && (
              <p className="text-error-text text-center" role="alert">
                {error}
              </p>
            )}
            <form.Subscribe selector={(state) => state.isSubmitting}>
              {(pending) => (
                <button
                  className="bg-ink text-surface mt-2 h-14 rounded-full text-[16px] font-medium"
                  disabled={pending}
                  type="submit"
                >
                  {pending ? m["auth.pending"]() : m["auth.signup"]()}
                </button>
              )}
            </form.Subscribe>
          </form>
        )}
        <Link
          className="text-sub hover:text-ink mt-6 inline-flex items-center gap-2"
          to="/auth/register"
        >
          <ArrowLeft size={16} />
          {m["register.back"]()}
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
