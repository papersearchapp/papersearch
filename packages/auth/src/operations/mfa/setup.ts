import { Effect } from "effect";
import {
  MfaDisabled,
  MfaFailed,
  SessionAgeError,
  SessionLookupFailed,
} from "../../error";
import { Identity } from "../../identity";
import type { MfaCredentials } from "./management";
import { mfaManagementError } from "./management";

export function isMfaSessionFresh(createdAt: Date) {
  return createdAt.getTime() >= Date.now() - 10 * 60 * 1000;
}

export const setupUserMfa = Effect.fn("Auth/SetupUserMfa")(function* ({
  headers,
  password,
}: MfaCredentials) {
  const identity = yield* Identity;
  const { mfa } = identity;

  if (mfa === "disabled") {
    return yield* Effect.fail(new MfaDisabled());
  }

  const { session } = yield* identity.session(headers);
  if (!session) {
    return yield* new SessionLookupFailed();
  }

  if (!isMfaSessionFresh(session.createdAt)) {
    return yield* new SessionAgeError();
  }

  // Enrollment stays pending until Better Auth verifies the first TOTP
  const result = yield* Effect.tryPromise({
    try: () =>
      identity.auth.api.enableTwoFactor({
        headers,
        body: { password },
        returnHeaders: true,
      }),
    catch: mfaManagementError,
  });

  if (result.response.method !== "totp") {
    return yield* Effect.fail(new MfaFailed());
  }

  return {
    status: "mfa_verification_required",
    headers: result.headers,
    totpURI: result.response.totpURI,
    backupCodes: result.response.backupCodes,
  } as const;
});
