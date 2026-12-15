import { Data } from "effect";
export class SupersededJob extends Data.TaggedError("SupersededJob")<{
  message: string;
}> {}
export class InvalidDocument extends Data.TaggedError("InvalidDocument")<{
  message: string;
}> {}
export class EmbeddingUnavailable extends Data.TaggedError(
  "EmbeddingUnavailable"
)<{ message: string }> {}
export class ProcessingFailed extends Data.TaggedError("ProcessingFailed")<{
  message: string;
}> {}
