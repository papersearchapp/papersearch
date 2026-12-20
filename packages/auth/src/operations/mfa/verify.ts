import { APIError } from "better-auth/api";
import { Effect } from "effect";
import { InvalidMfaCode, MfaFailed } from "../../error";
import { Identity } from "../../identity";

export const verifyUserMfaCode = Effect.fn("Auth/VerifyUserMfaCode")(
  function* ({
    headers,
    code,
    method = "totp",
  }: {
    headers: Headers;
    code: string;
    method?: "totp" | "backup";
  }) {
    const identity = yield* Identity;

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

    // Forward rotated session cookies without exposing the raw session token.
    return { status: "authenticated", headers: result.headers } as const;
  }
);
