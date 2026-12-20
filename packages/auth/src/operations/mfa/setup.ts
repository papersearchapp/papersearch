import { Effect } from "effect";
import { MfaDisabled, MfaFailed } from "../../error";
import { Identity } from "../../identity";
import { authSettings } from "../../settings";
import type { MfaCredentials } from "./management";
import { mfaManagementError } from "./management";

export const setupUserMfa = Effect.fn("Auth/SetupUserMfa")(function* ({
  headers,
  password,
}: MfaCredentials) {
  const identity = yield* Identity;
  const { mfa } = yield* authSettings;
  if (mfa === "disabled") {
    return yield* Effect.fail(new MfaDisabled());
  }

  // Enrollment stays pending until Better Auth verifies the first TOTP.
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
