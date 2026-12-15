import { Data } from "effect";

export class EnqueueFailed extends Data.TaggedError("EnqueueFailed") {}
