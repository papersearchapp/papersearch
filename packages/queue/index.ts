import { Broker } from "@papersearch/bullmq";
import { and, Database, documents, eq, lt, or, sql } from "@papersearch/db";
import { Effect } from "effect";

interface Ticket {
  id: string;
  revision: number;
}
export const jobId = (t: Ticket) => `${t.id}-${t.revision}`;
export const enqueue = (ticket: Ticket) =>
  Effect.gen(function* () {
    const q = yield* Broker;
    yield* Effect.tryPromise(() =>
      q.add(
        "process",
        { id: ticket.id, revision: ticket.revision },
        { jobId: jobId(ticket) }
      )
    );
  });
// Postgres is the outbox. Recover dropped publishes and stalled jobs.
export const reconcile = Effect.gen(function* () {
  const { db } = yield* Database;
  const q = yield* Broker;
  const pending = yield* Effect.tryPromise(() =>
    db
      .select({ id: documents.id, revision: documents.revision })
      .from(documents)
      .where(
        or(
          eq(documents.status, "queued"),
          and(
            eq(documents.status, "running"),
            lt(documents.touched, new Date(Date.now() - 120_000))
          )
        )
      )
      .orderBy(documents.touched)
      .limit(100)
  );
  for (const row of pending) {
    const state = yield* Effect.tryPromise(() => q.getJobState(jobId(row)));
    if (state === "unknown") {
      yield* enqueue(row);
    }
    if (state === "failed" || state === "completed") {
      yield* Effect.tryPromise(() =>
        db
          .update(documents)
          .set({ status: "failed", stage: null, reason: "interrupted" })
          .where(
            and(
              eq(documents.id, row.id),
              eq(documents.revision, row.revision),
              sql`status in ('running','queued')`
            )
          )
      );
    }
  }
});
