import { Data } from "effect";
export class MissingObjectBody extends Data.TaggedError("MissingObjectBody")<{
  message: string;
}> {}

export class StorageRequestFailed extends Data.TaggedError(
  "StorageRequestFailed"
) {}
