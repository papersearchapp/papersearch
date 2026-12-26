import type { authFailureReason } from "@papersearch/contracts/shared";
import { Data } from "effect";

export type FailureReason =
  | ReturnType<typeof authFailureReason>
  | "invalidMfa"
  | "expired"
  | "workspaceDuplicate"
  | "workspaceLimit"
  | "inviteOwnerOnly"
  | "duplicate"
  | "documentBusy"
  | "size"
  | "format";

export class ApiFailure extends Data.TaggedError("ApiFailure")<{
  reason: FailureReason;
}> {}

export class AuthenticationRateLimited extends Data.TaggedError(
  "AuthenticationRateLimited"
)<{ retryAfter: number }> {}

export class WorkspaceNotFound extends Data.TaggedError("WorkspaceNotFound") {}

export class InvalidWorkspaceError extends Data.TaggedError(
  "InvalidWorkspaceError"
) {}
