import {
  Identity,
  InvalidCredentials,
  identityFailure,
  MfaRequired,
  requiresEnrollment,
} from "@pilot/auth";
import { Effect } from "effect";

export const requireSession = Effect.fn("Dashboard.session")(function* (
  headers: Headers,
  mode: "account" | "verified" = "account"
) {
  const identity = yield* Identity;
  const { user, session } = yield* identity.lookupSession(headers);

  if (!(user && session)) {
    return yield* new InvalidCredentials();
  }

  const failure = identityFailure(user, identity);

  if (failure) {
    return yield* failure;
  }

  const needsEnrollment = requiresEnrollment(user, identity.mfa);

  if (mode === "account" && needsEnrollment) {
    return yield* new MfaRequired();
  }

  return { user, session, needsEnrollment };
});
