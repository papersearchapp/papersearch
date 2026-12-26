import { APIError } from "better-auth/api";
import { Effect } from "effect";
import { annotateAuth } from "../audit";
import { AuthenticationUnavailable, InvalidCredentials } from "../error";
import { Identity } from "../identity";
import { requiresEnrollment } from "../policy";

export const registerUserEmailPassword = Effect.fn(
  "Auth/RegisterUserEmailPassword"
)(function* ({
  email,
  password,
  name,
}: {
  email: string;
  password: string;
  name: string;
}) {
  const identity = yield* Identity;
  const { mfa, requireEmailVerification } = identity;

  const { headers, response } = yield* Effect.tryPromise({
    try: () =>
      identity.auth.api.signUpEmail({
        body: {
          email,
          password,
          name,
        },
        returnHeaders: true,
      }),
    catch: (error) =>
      error instanceof APIError && error.statusCode < 500
        ? new InvalidCredentials()
        : new AuthenticationUnavailable(),
  });

  if (!response.token && requireEmailVerification) {
    return {
      status: "email_verification_required",
      headers,
    } as const;
  }

  if (requiresEnrollment(response.user, mfa)) {
    return {
      status: "mfa_setup_required",
      headers,
    } as const;
  }

  return {
    status: "registered",
    headers,
  } as const;
}, annotateAuth);
