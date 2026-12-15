import { and, Database, databaseQuery, documents, eq } from "@papersearch/db";
import { pathFor, Storage } from "@papersearch/storage";
import { Effect } from "effect";

// Keep the deletion marker until every object has been removed. S3 deletes
// are idempotent, so recovery can repeat a partially completed purge.
export const purge = Effect.fn("Queue.purge")(function* (row: {
  id: string;
  space: string;
}) {
  const store = yield* Storage;
  const { db } = yield* Database;

  for (const area of ["thumbnail", "processed", "original"] as const) {
    yield* store.remove(pathFor(row, area));
  }

  yield* databaseQuery(() =>
    db
      .delete(documents)
      .where(
        and(
          eq(documents.space, row.space),
          eq(documents.id, row.id),
          eq(documents.status, "deleting")
        )
      )
  );
});
