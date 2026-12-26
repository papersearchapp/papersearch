import { APIError } from "better-auth/api";
import { Effect } from "effect";
import { annotateAuth, audit } from "../audit";
import {
  AuthenticationUnavailable,
  InvalidCredentials,
  UserNotVerified,
} from "../error";
import { Identity } from "../identity";
import { requiresEnrollment } from "../policy";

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
      catch: (error) => {
        if (!(error instanceof APIError) || error.statusCode >= 500) {
          return new AuthenticationUnavailable();
        }
        return identity.requireEmailVerification &&
          error.body?.code === "EMAIL_NOT_VERIFIED"
          ? new UserNotVerified()
          : new InvalidCredentials();
      },
    }).pipe(Effect.tapError(() => audit("login_failed")));

    if ("twoFactorRedirect" in response && response.twoFactorRedirect) {
      return {
        status: "mfa_required",
        headers,
      } as const;
    }

    yield* audit("login_success");
    if ("user" in response && requiresEnrollment(response.user, mfa)) {
      return {
        status: "mfa_setup_required",
        headers,
      } as const;
    }

    return {
      status: "authenticated",
      headers,
    } as const;
  },
  annotateAuth
);
