import { Data } from "effect";
export class NativeStageFailed extends Data.TaggedError("NativeStageFailed")<{
  message: string;
}> {}
export class ExtractionFailed extends Data.TaggedError("ExtractionFailed")<{
  reason: "invalid" | "limits" | "encrypted" | "locked_or_corrupt";
}> {}
export class UnsupportedBenchmarkFile extends Data.TaggedError(
  "UnsupportedBenchmarkFile"
)<{ message: string }> {}
export class InferenceFailed extends Data.TaggedError("InferenceFailed")<{
  message: string;
}> {}
