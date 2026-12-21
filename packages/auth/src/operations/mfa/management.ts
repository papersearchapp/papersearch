import { APIError } from "better-auth/api";
import { InvalidCredentials, MfaDisabled, MfaFailed } from "../../error";

export interface MfaCredentials {
  headers: Headers;
  password?: string;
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
