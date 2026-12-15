import { digest, identify } from "@papersearch/ai";
import { id, retryMode } from "@papersearch/contracts";
import {
  and,
  Database,
  databaseQuery,
  desc,
  documents,
  eq,
  inArray,
  metadata,
  or,
  pages,
  sql,
} from "@papersearch/db";
import { enqueue, purge } from "@papersearch/queue";
import { pathFor, Storage } from "@papersearch/storage";
import { Config, Effect, Result, Schema } from "effect";
import { invalid, Problem } from "./error";
import type { Access } from "./workspaces";

export const maxBytes = Config.schema(
  Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 100_000_000 })),
  "MAX_BYTES"
).pipe(Config.withDefault(25_000_000));

export const upload = Effect.fn("Document.upload")(function* (
  { space }: Access,
  file: FormDataEntryValue | null,
  limit: number
) {
  const { db } = yield* Database;
  const store = yield* Storage;

  if (!(file instanceof File)) {
    return yield* Effect.fail(new Problem({ status: 400, code: "invalid" }));
  }

  if (file.size > limit) {
    return yield* Effect.fail(new Problem({ status: 413, code: "size" }));
  }

  const body = Buffer.from(yield* Effect.tryPromise(() => file.arrayBuffer()));
  const mime = yield* identify(body);
  if (!mime) {
    return yield* Effect.fail(new Problem({ status: 415, code: "format" }));
  }

  const hash = yield* digest(body);
  const [row] = yield* databaseQuery(() =>
    db
      .insert(documents)
      .values({
        space,
        name: file.name.slice(0, 200).replaceAll("\0", ""),
        mime,
        hash,
      })
      .onConflictDoNothing()
      .returning()
  );

  if (!row) {
    return yield* Effect.fail(new Problem({ status: 409, code: "duplicate" }));
  }

  yield* store.put(pathFor(row), body);

  const [queued] = yield* databaseQuery(() =>
    db
      .update(documents)
      .set({ status: "queued" })
      .where(
        and(
          eq(documents.id, row.id),
          eq(documents.space, space),
          eq(documents.status, "uploading")
        )
      )
      .returning()
  );

  if (!queued) {
    return yield* Effect.fail(
      new Problem({ status: 503, code: "unavailable" })
    );
  }

  // The worker reconciles queued revisions from PostgreSQL if Redis is down.
  yield* enqueue(queued).pipe(
    Effect.catch(() => Effect.logWarning("Enqueue deferred"))
  );
  return Response.json({ id: row.id }, { status: 202 });
});

export const list = Effect.fn("Document.list")(function* (
  { space }: Access,
  term: string
) {
  const { db } = yield* Database;
  const query = term.trim().slice(0, 200);
  const fulltext = sql`websearch_to_tsquery('simple',${query})`;
  const matches = query
    ? or(
        sql`strpos(lower(${documents.name}), lower(${query})) > 0`,
        sql`exists (
          select 1 from pages
          where doc = ${documents.id}
            and to_tsvector('simple', normalized) @@ ${fulltext}
        )`,
        sql`exists (
          select 1 from tags
          where doc = ${documents.id} and lower(value) = lower(${query})
        )`
      )
    : undefined;

  const rows = yield* databaseQuery(() =>
    db
      .select({
        id: documents.id,
        name: documents.name,
        mime: documents.mime,
        created: documents.created,
        status: documents.status,
        stage: documents.stage,
        reason: documents.reason,
        preview: documents.preview,
        kind: sql<string | null>`${metadata.result}->>'kind'`,
        issuer: sql<
          string | null
        >`(select value from correspondents where doc=${documents.id})`,
        dates: sql<
          string[]
        >`array(select value from deadlines where doc=${documents.id})`,
        tags: sql<
          string[]
        >`array(select value from tags where doc=${documents.id})`,
      })
      .from(documents)
      .leftJoin(metadata, eq(metadata.doc, documents.id))
      .where(
        and(
          eq(documents.space, space),
          sql`${documents.status} <> 'deleting'`,
          matches
        )
      )
      .orderBy(desc(documents.created))
  );

  return Response.json(rows);
});

type Document = typeof documents.$inferSelect;

const getDocument = Effect.fn("Document.read")(function* (
  { space }: Access,
  key: string
) {
  const { db } = yield* Database;
  const doc = yield* Schema.decodeUnknownEffect(id)(key).pipe(
    Effect.mapError(() => invalid)
  );

  const match = and(eq(documents.space, space), eq(documents.id, doc));
  const [row] = yield* databaseQuery(() =>
    db.select().from(documents).where(match)
  );

  if (!row || row.status === "deleting") {
    return yield* Effect.fail(new Problem({ status: 404, code: "missing" }));
  }

  return row;
});

function idleRevision(row: Document) {
  return and(
    eq(documents.space, row.space),
    eq(documents.id, row.id),
    inArray(documents.status, ["failed", "partial", "ready"]),
    eq(documents.revision, row.revision)
  );
}

export const deleteDocument = Effect.fn("Document.delete")(function* (
  grant: Access,
  key: string
) {
  const row = yield* getDocument(grant, key);
  const { db } = yield* Database;
  const [marked] = yield* databaseQuery(() =>
    db
      .update(documents)
      .set({ status: "deleting", touched: new Date() })
      .where(idleRevision(row))
      .returning()
  );

  if (!marked) {
    return yield* Effect.fail(new Problem({ status: 409, code: "busy" }));
  }

  const result = yield* Effect.result(purge(marked));
  return Response.json(
    { id: row.id },
    { status: Result.isSuccess(result) ? 200 : 202 }
  );
});

export const retryDocument = Effect.fn("Document.retry")(function* (
  grant: Access,
  key: string,
  mode?: string
) {
  const row = yield* getDocument(grant, key);
  const { db } = yield* Database;
  const retry = yield* Schema.decodeUnknownEffect(retryMode)(
    mode ?? "all"
  ).pipe(Effect.mapError(() => invalid));
  const [updated] = yield* databaseQuery(() =>
    db
      .update(documents)
      .set({
        revision: sql`${documents.revision}+1`,
        status: "queued",
        stage: null,
        reason: null,
        mode: retry,
        touched: new Date(),
      })
      .where(idleRevision(row))
      .returning()
  );

  if (!updated) {
    return yield* Effect.fail(new Problem({ status: 409, code: "busy" }));
  }

  // The worker reconciles queued revisions from PostgreSQL if Redis is down.
  yield* enqueue(updated).pipe(
    Effect.catch(() => Effect.logWarning("Enqueue deferred"))
  );
  return Response.json({ id: row.id });
});

export const getDocumentDetails = Effect.fn("Document.detail")(function* (
  grant: Access,
  key: string
) {
  const row = yield* getDocument(grant, key);
  const scope = and(eq(documents.space, row.space), eq(documents.id, row.id));
  const { db } = yield* Database;
  const text = yield* databaseQuery(() =>
    db
      .select({ number: pages.number, normalized: pages.normalized })
      .from(pages)
      .innerJoin(documents, eq(pages.doc, documents.id))
      .where(scope)
      .orderBy(pages.number)
  );
  const [meta] = yield* databaseQuery(() =>
    db
      .select({ result: metadata.result })
      .from(metadata)
      .innerJoin(documents, eq(metadata.doc, documents.id))
      .where(scope)
  );

  return Response.json({ pages: text, result: meta?.result ?? null });
});

export const downloadDocument = Effect.fn("Document.download")(function* (
  grant: Access,
  key: string,
  area: "thumbnail" | "original"
) {
  const row = yield* getDocument(grant, key);
  const thumb = area === "thumbnail";
  if (thumb && !row.preview) {
    return yield* Effect.fail(new Problem({ status: 404, code: "missing" }));
  }

  const store = yield* Storage;
  const bytes = yield* store.get(pathFor(row, area));

  return new Response(bytes, {
    headers: {
      "Content-Type": thumb ? "image/jpeg" : row.mime,
      "Content-Disposition": thumb
        ? "inline"
        : `attachment; filename*=UTF-8''${encodeURIComponent(row.name)}`,
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
});
