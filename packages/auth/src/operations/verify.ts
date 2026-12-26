import { APIError } from "better-auth/api";
import { Effect } from "effect";
import { annotateAuth } from "../audit";
import { EmailVerificationFailed, InvalidEmailCode } from "../error";
import { Identity } from "../identity";

export const verifyUserEmailCode = Effect.fn("Auth/VerifyUserEmailCode")(
  function* ({ token, headers }: { token: string; headers?: Headers }) {
    const identity = yield* Identity;

    const result = yield* Effect.tryPromise({
      try: () =>
        identity.auth.api.verifyEmail({
          query: { token },
          headers,
          returnHeaders: true,
        }),
      catch: (error) =>
        error instanceof APIError && error.statusCode === 401
          ? new InvalidEmailCode()
          : new EmailVerificationFailed(),
    });

    if (!result.response?.status) {
      return yield* new InvalidEmailCode();
    }

    return { status: "verified", headers: result.headers } as const;
  },
  annotateAuth
);
