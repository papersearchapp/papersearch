import { Effect } from "effect";
import { annotateAuth, audit } from "../../audit";
import { MfaDisabled, MfaFailed } from "../../error";
import { Identity } from "../../identity";
import type { MfaCredentials } from "./management";
import { mfaManagementError, requireMfaManagement } from "./management";

export const setupUserMfa = Effect.fn("Auth/SetupUserMfa")(function* (
  input: MfaCredentials
) {
  const { headers, password } = input;
  const identity = yield* Identity;
  const { mfa } = identity;

  if (mfa === "disabled") {
    return yield* Effect.fail(new MfaDisabled());
  }

  yield* requireMfaManagement(input, "setup");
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

  yield* audit("mfa_setup");
  return {
    status: "mfa_verification_required",
    headers: result.headers,
    totpURI: result.response.totpURI,
    backupCodes: result.response.backupCodes,
  } as const;
}, annotateAuth);
