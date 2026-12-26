import { Effect } from "effect";
import { annotateAuth, audit } from "../../audit";
import { Identity } from "../../identity";
import type { MfaCredentials } from "./management";
import { mfaManagementError, requireMfaManagement } from "./management";

export const regenerateUserMfaBackupCodes = Effect.fn(
  "Auth/RegenerateUserMfaBackupCodes"
)(function* (input: MfaCredentials) {
  const { headers, password } = input;
  const identity = yield* Identity;

  // Better Auth replaces the entire set, invalidating even unused old codes.
  yield* requireMfaManagement(input, "regenerate");

  const result = yield* Effect.tryPromise({
    try: () =>
      identity.auth.api.generateBackupCodes({
        headers,
        body: { password },
        returnHeaders: true,
      }),
    catch: mfaManagementError,
  });

  yield* audit("mfa_regenerate");

  return {
    status: "backup_codes_regenerated",
    headers: result.headers,
    backupCodes: result.response.backupCodes,
  } as const;
}, annotateAuth);
