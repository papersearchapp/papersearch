import { Data } from "effect";

export class InvalidChatMessage extends Data.TaggedError(
  "InvalidChatMessage"
) {}

export class ChatUnavailable extends Data.TaggedError("ChatUnavailable") {}
