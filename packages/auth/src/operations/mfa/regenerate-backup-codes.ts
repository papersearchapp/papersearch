import { Effect } from "effect";
import { Identity } from "../../identity";
import type { MfaCredentials } from "./management";
import { mfaManagementError } from "./management";

export const regenerateUserMfaBackupCodes = Effect.fn(
  "Auth/RegenerateUserMfaBackupCodes"
)(function* ({ headers, password }: MfaCredentials) {
  const identity = yield* Identity;

  // Better Auth replaces the entire set, invalidating even unused old codes.
  const result = yield* Effect.tryPromise({
    try: () =>
      identity.auth.api.generateBackupCodes({
        headers,
        body: { password },
        returnHeaders: true,
      }),
    catch: mfaManagementError,
  });

  return {
    status: "backup_codes_regenerated",
    headers: result.headers,
    backupCodes: result.response.backupCodes,
  } as const;
});
