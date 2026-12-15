import { Data } from "effect";

export class TransactionFailed extends Data.TaggedError("TransactionFailed") {}

export class QueryFailed extends Data.TaggedError("QueryFailed") {}
