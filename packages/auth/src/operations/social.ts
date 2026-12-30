import { Effect } from "effect";
import { annotateAuth } from "../audit";
import { SocialLoginDisabled, SocialLoginFailed } from "../error";
import { Identity } from "../identity";

export const loginUserSocial = Effect.fn("Auth/LoginUserSocial")(function* (
  provider: "google" | "apple",
  original?: { user: { id: string }; session: { id: string } }
) {
  const identity = yield* Identity;

  yield* Effect.annotateCurrentSpan("auth.purpose", original ? "mfa" : "login");

  if (!identity.providers.includes(provider)) {
    return yield* new SocialLoginDisabled();
  }

  const account = original?.user;

  const { headers, response } = yield* Effect.tryPromise({
    try: () =>
      identity.auth.api.signInSocial({
        body: {
          additionalData: original
            ? {
                purpose: "mfa",
                originalSession: original.session.id,
                expectedUser: original.user.id,
              }
            : undefined,
          provider,
          callbackURL: account
            ? `/auth/mfa/setup?account=${encodeURIComponent(account.id)}`
            : "/",
          errorCallbackURL: "/auth/login?failed=true",
          disableRedirect: true,
        },
        returnHeaders: true,
      }),
    catch: () => new SocialLoginFailed(),
  });

  if (!response.url) {
    return yield* new SocialLoginFailed();
  }

  return { url: response.url, headers };
}, annotateAuth);
