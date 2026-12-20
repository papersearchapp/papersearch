import { Effect } from "effect";
import { MfaRequired } from "../../error";
import { Identity } from "../../identity";
import { authSettings } from "../../settings";
import type { MfaCredentials } from "./management";
import { mfaManagementError } from "./management";

export const disableUserMfa = Effect.fn("Auth/DisableUserMfa")(function* ({
  headers,
  password,
}: MfaCredentials) {
  const identity = yield* Identity;
  const { mfa } = yield* authSettings;

  // Enforce the site's enrollment policy before changing the account.
  if (mfa === "required") {
    return yield* Effect.fail(new MfaRequired());
  }

  const result = yield* Effect.tryPromise({
    try: () =>
      identity.auth.api.disableTwoFactor({
        headers,
        body: { password },
        returnHeaders: true,
      }),
    catch: mfaManagementError,
  });

  // Better Auth replaces the session when removing the second factor.
  return { status: "mfa_disabled", headers: result.headers } as const;
});
