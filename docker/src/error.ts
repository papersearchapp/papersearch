import { Data } from "effect";
export class ModelExists extends Data.TaggedError("ModelExists")<{
  message: string;
}> {}
export class ModelDownloadFailed extends Data.TaggedError(
  "ModelDownloadFailed"
)<{ message: string }> {}
export class ModelReadFailed extends Data.TaggedError("ModelReadFailed")<{
  message: string;
  cause: unknown;
}> {}
export class ChecksumMismatch extends Data.TaggedError("ChecksumMismatch")<{
  message: string;
}> {}
export class UnknownModel extends Data.TaggedError("UnknownModel")<{
  message: string;
}> {}
