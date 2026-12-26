import { APIError } from "better-auth/api";
import { Effect } from "effect";
import { annotateAuth, audit } from "../../audit";
import {
  InvalidMfaCode,
  MfaDisabled,
  MfaFailed,
  SessionAgeError,
  UserNotVerified,
} from "../../error";
import { Identity } from "../../identity";
import { isMfaSessionFresh } from "../session";

export const verifyUserMfaCode = Effect.fn("Auth/VerifyUserMfaCode")(
  function* ({
    active,
    headers,
    code,
    method = "totp",
  }: {
    active: {
      user: {
        twoFactorEnabled?: boolean | null;
        emailVerified: boolean;
      } | null;
      session: { createdAt: Date } | null;
    };
    headers: Headers;
    code: string;
    method?: "totp" | "backup";
  }) {
    const identity = yield* Identity;

    yield* Effect.annotateCurrentSpan(
      "auth.factor",
      method === "backup" ? "backup" : "totp"
    );

    if (active.user && !active.user.twoFactorEnabled) {
      if (identity.mfa === "disabled" || method !== "totp") {
        return yield* new MfaDisabled();
      }

      if (identity.requireEmailVerification && !active.user.emailVerified) {
        return yield* new UserNotVerified();
      }

      if (!(active.session && isMfaSessionFresh(active.session.createdAt))) {
        return yield* new SessionAgeError();
      }
    }

    return yield* verifyFactor(headers, code, method);
  },
  annotateAuth
);

export const verifyFactor = Effect.fn("Auth/VerifyFactor")(function* (
  headers: Headers,
  code: string,
  method: "totp" | "backup"
) {
  const identity = yield* Identity;

  yield* Effect.annotateCurrentSpan(
    "auth.factor",
    method === "backup" ? "backup" : "totp"
  );

  // The cookies identify either an enrollment session or a pending login.
  // Existing challenges must remain verifiable even if new enrollment is off.
  const request = { headers, body: { code }, returnHeaders: true } as const;

  const result = yield* Effect.tryPromise({
    try: async () =>
      method === "backup"
        ? identity.auth.api.verifyBackupCode(request)
        : identity.auth.api.verifyTOTP(request),
    catch: (error) =>
      error instanceof APIError && error.statusCode < 500
        ? new InvalidMfaCode()
        : new MfaFailed(),
  });

  yield* audit(method === "backup" ? "backup_verified" : "totp_verified");

  // Forward rotated session cookies without exposing the raw session token.
  return { status: "authenticated", headers: result.headers } as const;
}, annotateAuth);
