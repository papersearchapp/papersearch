import { Effect } from "effect";
import { InvalidCredentials } from "../error";
import { Identity } from "../identity";
import { authSettings } from "../settings";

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
  const { mfa, requireEmailVerification } = yield* authSettings;

  // TODO: telemetry, analytics and audit logs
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
    catch: () => new InvalidCredentials(),
  });

  if (!response.token && requireEmailVerification) {
    return {
      status: "email_verification_required",
      headers,
    } as const;
  }

  if (mfa === "required" && !response.user.twoFactorEnabled) {
    return {
      status: "mfa_setup_required",
      headers,
    } as const;
  }

  return {
    status: "registered",
    headers,
  } as const;
});
