import { Effect } from "effect";
import { InvalidCredentials, MfaRequired, UserNotVerified } from "../error";
import { Identity } from "../identity";

export const requireSession = Effect.fn("Auth/RequireSession")(function* (
  headers: Headers
) {
  const { session, requireEmailVerification, mfa } = yield* Identity;
  const user = yield* session(headers);

  if (!user) {
    return yield* new InvalidCredentials();
  }

  if (requireEmailVerification && !user.emailVerified) {
    return yield* new UserNotVerified();
  }

  if (mfa === "required" && !user.twoFactorEnabled) {
    return yield* new MfaRequired();
  }

  return user;
});
