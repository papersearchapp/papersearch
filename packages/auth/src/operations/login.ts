import { APIError } from "better-auth/api";
import { Effect } from "effect";
import { InvalidCredentials, UserNotVerified } from "../error";
import { Identity } from "../identity";

export const loginUserEmailPassword = Effect.fn("Auth/LoginUserEmailPassword")(
  function* ({
    email,
    password,
    remember,
  }: {
    email: string;
    password: string;
    remember?: boolean;
  }) {
    const identity = yield* Identity;
    const { mfa } = identity;
    // TODO: add custom ratelimiting, audit, telementry and analytics

    const { headers, response } = yield* Effect.tryPromise({
      try: () =>
        identity.auth.api.signInEmail({
          body: {
            email,
            password,
            rememberMe: remember ?? true,
          },
          returnHeaders: true,
        }),
      catch: (error) =>
        identity.requireEmailVerification &&
        error instanceof APIError &&
        error.body?.code === "EMAIL_NOT_VERIFIED"
          ? new UserNotVerified()
          : new InvalidCredentials(),
    });

    if ("twoFactorRedirect" in response && response.twoFactorRedirect) {
      return {
        status: "mfa_required",
        headers,
      } as const;
    }

    if (
      mfa === "required" &&
      "user" in response &&
      !response.user.twoFactorEnabled
    ) {
      return {
        status: "mfa_setup_required",
        headers,
      } as const;
    }

    return {
      status: "authenticated",
      headers,
    } as const;
  }
);
