import { Data } from "effect";

export class InvalidConfiguration extends Data.TaggedError(
  "InvalidConfiguration"
)<{ message: string }> {}

export class SessionLookupFailed extends Data.TaggedError(
  "SessionLookupFailed"
) {}
