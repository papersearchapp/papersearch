import { APIError } from "better-auth/api";
import { Effect } from "effect";
import { annotateAuth } from "../../audit";
import {
  ExistingFactorRequired,
  InvalidCredentials,
  MfaDisabled,
  MfaFailed,
  SessionAgeError,
} from "../../error";
import { isMfaSessionFresh } from "../session";
import { verifyFactor } from "./verify";

export interface MfaCredentials {
  code?: string;
  headers: Headers;
  password?: string;
  session: { createdAt: Date };
  user: { twoFactorEnabled?: boolean | null };
}

export function mfaManagementError(error: unknown) {
  if (!(error instanceof APIError) || error.statusCode >= 500) {
    return new MfaFailed();
  }
  if (error.body?.code === "TWO_FACTOR_NOT_ENABLED") {
    return new MfaDisabled();
  }
  return new InvalidCredentials();
}

export const requireMfaManagement = Effect.fn("Auth/RequireMfaManagement")(
  function* (
    { headers, session, user, code }: MfaCredentials,
    action: "setup" | "disable" | "regenerate"
  ) {
    yield* Effect.annotateCurrentSpan("auth.action", action);

    if (!isMfaSessionFresh(session.createdAt)) {
      return yield* new SessionAgeError();
    }
    if (action === "setup") {
      if (user.twoFactorEnabled) {
        return yield* new ExistingFactorRequired();
      }
      return;
    }
    if (!user.twoFactorEnabled) {
      return yield* new MfaDisabled();
    }
    if (!code) {
      return yield* new ExistingFactorRequired();
    }
    yield* verifyFactor(headers, code, "totp");
  },
  annotateAuth
);
