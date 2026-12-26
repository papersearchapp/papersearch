import type { FailureReason } from "../error";
import { m } from "../paraglide/messages";

export type ApiResult<T> =
  { ok: true; value: T } | { ok: false; reason: FailureReason };

export class RequestFailed extends Error {
  constructor(readonly reason: FailureReason) {
    if (reason === "invalidMfa") {
      super(m["mfa.invalid"]());
      return;
    }

    super(
      reason === "expired" ? m["errors.failure"]() : m[`errors.${reason}`]()
    );
  }
}

export function unwrap<T>(result: ApiResult<T>) {
  if (result.ok) {
    return result.value;
  }
  if (result.reason === "expired") {
    location.reload();
  }
  throw new RequestFailed(result.reason);
}

// Never render framework errors, validation details or upstream response bodies.
export function message(error: unknown) {
  return error instanceof RequestFailed ? error.message : m["errors.failure"]();
}
