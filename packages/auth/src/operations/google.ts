import { Effect } from "effect";
import { GoogleLoginDisabled, GoogleLoginFailed } from "../error";
import { Identity } from "../identity";

export const loginUserGoogle = Effect.fn("Auth/LoginUserGoogle")(function* (
  reauthHeaders?: Headers
) {
  const identity = yield* Identity;
  if (!identity.auth.options.socialProviders.google) {
    return yield* new GoogleLoginDisabled();
  }

  const account = reauthHeaders
    ? (yield* identity.session(reauthHeaders)).user
    : null;
  if (reauthHeaders && !account) {
    return yield* new GoogleLoginFailed();
  }

  const { headers, response } = yield* Effect.tryPromise({
    try: () =>
      identity.auth.api.signInSocial({
        body: {
          provider: "google",
          callbackURL: account
            ? `/auth/mfa/setup?account=${encodeURIComponent(account.id)}`
            : "/",
          errorCallbackURL: "/auth/login?failed=true",
          disableRedirect: true,
        },
        returnHeaders: true,
      }),
    catch: () => new GoogleLoginFailed(),
  });

  if (!response.url) {
    return yield* new GoogleLoginFailed();
  }

  return { url: response.url, headers };
});
