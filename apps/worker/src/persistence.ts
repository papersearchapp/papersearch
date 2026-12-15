import type { Chunk, Structured } from "@papersearch/ai";
import {
  and,
  chunks,
  correspondents,
  Database,
  databaseQuery,
  deadlines,
  documents,
  eq,
  inArray,
  metadata,
  pages,
  tags,
  transaction,
} from "@papersearch/db";
import { Effect } from "effect";
import { SupersededJob } from "./error";

export type Document = typeof documents.$inferSelect;

// A retry or deletion invalidates every pending write for the old revision.
export const current = (row: Pick<Document, "id" | "revision">) =>
  and(
    eq(documents.id, row.id),
    eq(documents.revision, row.revision),
    inArray(documents.status, ["queued", "running"])
  );

export const advance = Effect.fn("Job.advance")(function* (
  row: Document,
  stage: NonNullable<Document["stage"]>
) {
  const { db } = yield* Database;
  const [updated] = yield* databaseQuery(() =>
    db
      .update(documents)
      .set({ stage, touched: new Date() })
      .where(current(row))
      .returning({ id: documents.id })
  );

  if (!updated) {
    return yield* Effect.fail(new SupersededJob({ message: "Superseded job" }));
  }
});

export const savePages = Effect.fn("Job.savePages")(
  (row: Document, version: string, structured: Structured[]) =>
    transaction(
      Effect.fn(function* (tx) {
        const [claimed] = yield* databaseQuery(() =>
          tx
            .update(documents)
            .set({ preview: true, version, mode: "all" })
            .where(current(row))
            .returning()
        );

        if (!claimed) {
          return yield* Effect.fail(
            new SupersededJob({ message: "Superseded job" })
          );
        }

        yield* databaseQuery(() =>
          tx.delete(pages).where(eq(pages.doc, row.id))
        );
        yield* databaseQuery(() =>
          tx.insert(pages).values(
            structured.map((page) => ({
              doc: row.id,
              number: page.number,
              normalized: page.normalized,
              raw: page.raw,
              layout: page,
            }))
          )
        );
      })
    )
);

interface Analysis {
  dates: string[];
  issuer: string | null;
  labels: string[];
  result: object;
}

export const saveIndex = Effect.fn("Job.saveIndex")(function* (
  row: Document,
  vectors: readonly Chunk[],
  { analysis, partial }: { analysis?: Analysis; partial: boolean }
) {
  const doc = row.id;

  yield* transaction(
    Effect.fn(function* (tx) {
      const [claimed] = yield* databaseQuery(() =>
        tx
          .update(documents)
          .set({
            status: partial ? "partial" : "ready",
            stage: null,
            reason: partial ? "model" : null,
            touched: new Date(),
          })
          .where(current(row))
          .returning()
      );

      if (!claimed) {
        return;
      }

      yield* databaseQuery(() => tx.delete(chunks).where(eq(chunks.doc, doc)));
      for (let start = 0; start < vectors.length; start += 100) {
        const batch = vectors
          .slice(start, start + 100)
          .map((data) => ({ doc, key: data.key, data }));
        yield* databaseQuery(() => tx.insert(chunks).values(batch));
      }

      // An embeddings-only retry must retain all extracted metadata.
      if (!analysis) {
        return;
      }

      for (const table of [tags, metadata, deadlines, correspondents]) {
        yield* databaseQuery(() => tx.delete(table).where(eq(table.doc, doc)));
      }

      const { result, dates, labels, issuer } = analysis;
      yield* databaseQuery(() => tx.insert(metadata).values({ doc, result }));

      if (dates.length) {
        yield* databaseQuery(() =>
          tx.insert(deadlines).values(dates.map((value) => ({ doc, value })))
        );
      }

      if (labels.length) {
        yield* databaseQuery(() =>
          tx.insert(tags).values(labels.map((value) => ({ doc, value })))
        );
      }

      if (issuer) {
        yield* databaseQuery(() =>
          tx.insert(correspondents).values({ doc, value: issuer })
        );
      }
    })
  );
});
