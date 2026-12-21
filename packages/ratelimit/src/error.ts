import { Data } from "effect";

export class RateLimitUnavailable extends Data.TaggedError(
  "RateLimitUnavailable"
) {}
export class InvalidRateLimit extends Data.TaggedError("InvalidRateLimit") {}
