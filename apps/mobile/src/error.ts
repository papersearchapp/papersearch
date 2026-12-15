import { Data } from "effect";
export class CameraPermissionDenied extends Data.TaggedError(
  "CameraPermissionDenied"
)<{ message: string }> {}
export class Expired extends Data.TaggedError("Expired") {}
export class InsecureEndpoint extends Data.TaggedError("InsecureEndpoint")<{
  message: string;
}> {}
export class AuthenticationFailed extends Data.TaggedError(
  "AuthenticationFailed"
)<{ message: string }> {}
export class DocumentBusy extends Data.TaggedError("DocumentBusy")<{
  message: string;
}> {}
export class DuplicateDocument extends Data.TaggedError("DuplicateDocument")<{
  message: string;
}> {}
export class RequestFailed extends Data.TaggedError("RequestFailed")<{
  message: string;
}> {}
export class UploadFailed extends Data.TaggedError("UploadFailed")<{
  message: string;
}> {}
export class MissingSessionProvider extends Data.TaggedError(
  "MissingSessionProvider"
) {}
export class SessionCleanupFailed extends Data.TaggedError(
  "SessionCleanupFailed"
)<{
  message: string;
}> {}
