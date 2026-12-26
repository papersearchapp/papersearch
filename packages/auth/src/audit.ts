import { Effect } from "effect";

type Event =
  | "reset_delivery_failed"
  | "login_failed"
  | "login_success"
  | "mfa_setup"
  | "mfa_disable"
  | "mfa_regenerate"
  | "password_reset"
  | "totp_verified"
  | "backup_verified"
  | "sessions_revoked";

export function audit(event: Event) {
  return Effect.logInfo(`auth.${event}`);
}

// Effect.fn runs this inside its operation span. Only domain tags and
// fixed workflow states may leave the operation.
export function annotateAuth<
  A,
  E extends { readonly _tag: string },
  R,
  Args extends unknown[],
>(task: Effect.Effect<A, E, R>, ..._args: Args) {
  return task.pipe(
    Effect.tapError((error) =>
      Effect.annotateCurrentSpan("error.type", error._tag)
    ),
    Effect.tap((result) => {
      if (typeof result !== "object" || !result || !("status" in result)) {
        return Effect.void;
      }

      switch (result.status) {
        case "authenticated":
        case "registered":
        case "email_verification_required":
        case "mfa_required":
        case "mfa_setup_required":
        case "mfa_verification_required":
        case "verified":
        case "mfa_disabled":
        case "backup_codes_regenerated":
          return Effect.annotateCurrentSpan("auth.result", result.status);
        default:
          return Effect.void;
      }
    })
  );
}
