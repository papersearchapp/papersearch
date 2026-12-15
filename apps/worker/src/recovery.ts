import {
  and,
  Database,
  databaseQuery,
  documents,
  eq,
  lt,
} from "@papersearch/db";
import { purge, reconcile } from "@papersearch/queue";
import { pathFor, Storage } from "@papersearch/storage";
import { Effect, Schedule } from "effect";

const recover = Effect.gen(function* () {
  const { db } = yield* Database;
  const store = yield* Storage;

  yield* reconcile;

  const deleting = yield* databaseQuery(() =>
    db
      .select({ id: documents.id, space: documents.space })
      .from(documents)
      .where(eq(documents.status, "deleting"))
  );

  for (const row of deleting) {
    yield* purge(row).pipe(
      Effect.catch(() => Effect.logError("Document cleanup unavailable"))
    );
  }

  const stale = yield* databaseQuery(() =>
    db
      .select()
      .from(documents)
      .where(
        and(
          eq(documents.status, "uploading"),
          lt(documents.touched, new Date(Date.now() - 3_600_000))
        )
      )
  );

  for (const row of stale) {
    yield* store.remove(pathFor(row));
    yield* databaseQuery(() =>
      db
        .delete(documents)
        .where(and(eq(documents.id, row.id), eq(documents.status, "uploading")))
    );
  }

  yield* Effect.tryPromise(() =>
    Bun.write("/tmp/papersearch-health", String(Date.now()))
  );
});

export const recovery = recover.pipe(
  Effect.catch(() => Effect.logError("Recovery unavailable")),
  Effect.withSpan("Worker.recovery", { root: true }),
  Effect.repeat(Schedule.spaced("20 seconds"))
);
