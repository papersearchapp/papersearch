import { Data } from "effect";

export class BrokerUnavailable extends Data.TaggedError("BrokerUnavailable") {}

export class JobFailed extends Data.TaggedError("JobFailed") {}
