import { Effect } from "effect";
import { annotateAuth } from "../audit";
import { GoogleLoginDisabled, GoogleLoginFailed } from "../error";
import { Identity } from "../identity";

export const loginUserGoogle = Effect.fn("Auth/LoginUserGoogle")(
  function* (original?: { user: { id: string }; session: { id: string } }) {
    const identity = yield* Identity;

    yield* Effect.annotateCurrentSpan(
      "auth.purpose",
      original ? "mfa" : "login"
    );

    if (!identity.googleEnabled) {
      return yield* new GoogleLoginDisabled();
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
  },
  annotateAuth
);
