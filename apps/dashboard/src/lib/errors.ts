import { Data } from "effect";

export class UserNotOwnerError extends Data.TaggedError("UserNotOwnerError") {}
