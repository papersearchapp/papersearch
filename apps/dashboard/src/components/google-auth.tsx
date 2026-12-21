import { useMutation } from "@tanstack/react-query";
import { loginSocial } from "@/lib/auth/login";
import { m } from "@/paraglide/messages";

export function GoogleAuth({
  label,
  callbackFailed = false,
  resumeMfa = false,
  showDivider = true,
}: {
  label: string;
  callbackFailed?: boolean;
  resumeMfa?: boolean;
  showDivider?: boolean;
}) {
  const login = useMutation({
    mutationFn: async () => {
      const result = await loginSocial({ data: { resumeMfa } });
      if (!result.ok) {
        throw new Error("limited" in result ? "limited" : "unavailable");
      }
      return result.value.url;
    },
    onSuccess: (url) => location.assign(url),
  });

  const busy = login.isPending || login.isSuccess;

  return (
    <>
      <div aria-busy={busy} className="grid gap-3">
        <button
          className="auth-method"
          disabled={busy}
          onClick={() => login.mutate()}
          type="button"
        >
          <img alt="" src="/google.svg" />
          {label}
        </button>
      </div>
      {(login.isError || (login.isIdle && callbackFailed)) && (
        <p className="text-error-text mt-4" role="alert">
          {login.error?.message === "limited"
            ? m["errors.tooManyAttempts"]()
            : m["auth.unavailable"]()}
        </p>
      )}
      {showDivider && (
        <div className="text-sub before:bg-line after:bg-line my-6 flex items-center gap-4 before:h-px before:flex-1 after:h-px after:flex-1">
          {m["auth.or"]()}
        </div>
      )}
    </>
  );
}
