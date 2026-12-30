import { useMutation } from "@tanstack/react-query";
import { loginSocial } from "@/lib/auth/login";
import { m } from "@/paraglide/messages";

export function SocialAuth({
  providers,
  register = false,
  callbackFailed = false,
  resumeMfa = false,
  showDivider = true,
}: {
  providers: ("google" | "apple")[];
  register?: boolean;
  callbackFailed?: boolean;
  resumeMfa?: boolean;
  showDivider?: boolean;
}) {
  const login = useMutation({
    mutationFn: async (provider: "google" | "apple") => {
      const result = await loginSocial({ data: { provider, resumeMfa } });
      if (!result.ok) {
        throw new Error(
          result.reason === "tooManyAttempts" ? "limited" : "unavailable"
        );
      }
      return result.value.url;
    },
    onSuccess: (url) => location.assign(url),
  });

  const busy = login.isPending || login.isSuccess;

  return (
    <>
      <div aria-busy={busy} className="grid gap-3">
        {providers.map((provider) => (
          <button
            className="auth-method"
            disabled={busy}
            key={provider}
            onClick={() => login.mutate(provider)}
            type="button"
          >
            {provider === "google" ? (
              <img alt="" src="/google.svg" />
            ) : (
              <svg aria-hidden="true" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17 1c0 2.7-2.2 5-5 5 0-2.5 2.3-4.9 5-5ZM20.9 8.3c-3.8 2.3-3.5 7.4.6 9-1 2.5-3 5.7-5 5.7-1.6 0-2.3-1-4.1-1s-2.8 1-4.1 1C5.4 23 2 16.8 2 12.5 2 8.8 4.5 6 7.9 6c1.7 0 3.2 1.1 4.4 1.1C13.5 7.1 15 6 17 6c1.6 0 3 .8 3.9 2.3Z" />
              </svg>
            )}
            {m[`${register ? "register" : "auth"}.${provider}` as const]()}
          </button>
        ))}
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
