import { Data } from "effect";

export class RedisUnavailable extends Data.TaggedError("RedisUnavailable") {}
