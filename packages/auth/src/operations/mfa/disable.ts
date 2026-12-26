import { Effect } from "effect";
import { annotateAuth, audit } from "../../audit";
import { MfaRequired } from "../../error";
import { Identity } from "../../identity";
import type { MfaCredentials } from "./management";
import { mfaManagementError, requireMfaManagement } from "./management";

export const disableUserMfa = Effect.fn("Auth/DisableUserMfa")(function* (
  input: MfaCredentials
) {
  const { headers, password } = input;
  const identity = yield* Identity;
  const { mfa } = identity;

  // Enforce the site's enrollment policy before changing the account.
  if (mfa === "required") {
    return yield* Effect.fail(new MfaRequired());
  }

  yield* requireMfaManagement(input, "disable");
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
  yield* audit("mfa_disable");
  return { status: "mfa_disabled", headers: result.headers } as const;
}, annotateAuth);
