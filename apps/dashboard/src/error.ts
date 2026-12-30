import { Data } from "effect";

export type FailureReason =
  | "accountExists"
  | "invalidLogin"
  | "tooManyAttempts"
  | "serviceUnavailable"
  | "invalidName"
  | "invalidEmail"
  | "passwordLength"
  | "failure"
  | "invalidMfa"
  | "expired";

export class AuthenticationRateLimited extends Data.TaggedError(
  "AuthenticationRateLimited"
)<{ retryAfter: number }> {}

export class WorkspaceNotFoundError extends Data.TaggedError(
  "WorkspaceNotFoundError"
) {}

export class DocumentNotFoundError extends Data.TaggedError(
  "DocumentNotFoundError"
) {}

export class AttachmentStorageError extends Data.TaggedError(
  "AttachmentStorageError"
) {}

export class ChatNotFoundError extends Data.TaggedError("ChatNotFoundError") {}
