import { Data } from "effect";

export class InvalidConfiguration extends Data.TaggedError(
  "InvalidConfiguration"
)<{ message: string }> {}

export class SessionLookupFailed extends Data.TaggedError(
  "SessionLookupFailed"
) {}

export class InvalidCredentials extends Data.TaggedError(
  "InvalidCredentials"
) {}

export class UserNotVerified extends Data.TaggedError("UserNotVerified") {}

export class UserAlreadyExists extends Data.TaggedError("UserAlreadyExists") {}

export class MfaDisabled extends Data.TaggedError("MfaDisabled") {}

export class InvalidMfaCode extends Data.TaggedError("InvalidMfaCode") {}

export class MfaFailed extends Data.TaggedError("MfaFailed") {}

export class MfaRequired extends Data.TaggedError("MfaRequired") {}

export class GoogleLoginDisabled extends Data.TaggedError(
  "GoogleLoginDisabled"
) {}

export class GoogleLoginFailed extends Data.TaggedError("GoogleLoginFailed") {}

export class InvalidEmailCode extends Data.TaggedError("InvalidEmailCode") {}

export class EmailVerificationFailed extends Data.TaggedError(
  "EmailVerificationFailed"
) {}

export class MailRenderFailed extends Data.TaggedError("MailRenderFailed") {}

export class SessionAgeError extends Data.TaggedError("SessionAgeError") {}

export class AuthenticationUnavailable extends Data.TaggedError(
  "AuthenticationUnavailable"
) {}

export class ExistingFactorRequired extends Data.TaggedError(
  "ExistingFactorRequired"
) {}
