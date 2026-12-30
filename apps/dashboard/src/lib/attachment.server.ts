import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { Effect } from "effect";
import { AttachmentStorageError } from "@/error";

export const storeAttachment = Effect.fn("dashboard/StoreAttachment")(
  function* (spaceId: string, file: File) {
    const directory = join(homedir(), ".pilot", "attachments", spaceId);
    const id = crypto.randomUUID();

    yield* Effect.tryPromise({
      try: () => mkdir(directory, { recursive: true, mode: 0o700 }),
      catch: () => new AttachmentStorageError(),
    });

    yield* Effect.tryPromise({
      try: (signal) =>
        writeFile(join(directory, id), file.stream(), {
          signal,
          flag: "wx",
          mode: 0o600,
        }),
      catch: () => new AttachmentStorageError(),
    });

    return id;
  }
);
