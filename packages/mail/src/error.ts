import { Data } from "effect";

export class InvalidMailSettings extends Data.TaggedError(
  "InvalidMailSettings"
)<{ message: string }> {}

export class MailDeliveryFailed extends Data.TaggedError(
  "MailDeliveryFailed"
) {}
