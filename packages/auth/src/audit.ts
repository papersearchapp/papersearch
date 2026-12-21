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
