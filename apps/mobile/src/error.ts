import { Data } from "effect";
export class Expired extends Data.TaggedError("Expired") {}
export class InsecureEndpoint extends Data.TaggedError("InsecureEndpoint")<{
  message: string;
}> {}
export class AuthenticationFailed extends Data.TaggedError(
  "AuthenticationFailed"
)<{ message: string }> {}
export class RequestFailed extends Data.TaggedError("RequestFailed")<{
  message: string;
}> {}
export class SessionCleanupFailed extends Data.TaggedError(
  "SessionCleanupFailed"
)<{
  message: string;
}> {}
