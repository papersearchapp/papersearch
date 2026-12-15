import type { Chunk, Structured } from "@papersearch/ai";
import {
  analyze,
  chunk,
  digest,
  ExtractionFailed,
  embed,
  identify,
  infer,
  llama,
  matchDocuments,
  parsed,
  parseFile,
  resolveKind,
} from "@papersearch/ai";
import { job } from "@papersearch/contracts";
import {
  and,
  chunks,
  Database,
  databaseQuery,
  desc,
  documents,
  eq,
  metadata,
  pages,
  sql,
} from "@papersearch/db";
import { pathFor, Storage } from "@papersearch/storage";
import { Effect, Schema } from "effect";
import {
  EmbeddingUnavailable,
  InvalidDocument,
  ProcessingFailed,
} from "./error";
import type { Document } from "./persistence";
import { advance, current, saveIndex, savePages } from "./persistence";
import { Settings } from "./settings";

const readPages = Effect.fn("Job.readPages")(function* (row: Document) {
  const { config, version } = yield* Settings;
  const { db } = yield* Database;
  const store = yield* Storage;

  if (row.version === version && row.mode !== "ocr") {
    const saved = yield* databaseQuery(() =>
      db.select().from(pages).where(eq(pages.doc, row.id)).orderBy(pages.number)
    );

    if (saved.length) {
      const input = yield* Effect.forEach(saved, (page) =>
        Schema.decodeUnknownEffect(parsed)(page.layout)
      );
      return { input, cached: true };
    }
  }

  const file = yield* store.get(pathFor(row));
  if (
    (yield* digest(file)) !== row.hash ||
    (yield* identify(file)) !== row.mime
  ) {
    return yield* Effect.fail(new InvalidDocument({ message: "invalid" }));
  }

  const result = yield* parseFile(file, row.mime, config);
  yield* store.put(pathFor(row, "thumbnail"), result.thumbnail);

  return { input: result.pages, cached: false };
});

const loadHistory = Effect.fn("Job.history")(function* (row: Document) {
  const { db } = yield* Database;
  const { id } = row;

  return yield* databaseQuery(() =>
    db
      .select({
        id: documents.id,
        hash: documents.hash,
        textHash: sql<string>`${metadata.result}->>'textHash'`,
        simhash: sql<string>`${metadata.result}->>'simhash'`,
        kind: sql<string>`${metadata.result}->>'kind'`,
        references: sql<
          string[]
        >`coalesce(${metadata.result}->'references','[]'::jsonb)`,
        first: sql<unknown>`(select data from chunks where doc=${documents.id} and data->>'chunkIndex'='0' limit 1)`,
      })
      .from(documents)
      .innerJoin(metadata, eq(metadata.doc, documents.id))
      .where(
        and(
          eq(documents.space, row.space),
          sql`${documents.status} <> 'deleting'`,
          sql`${documents.id}<>${id}`
        )
      )
      .orderBy(desc(documents.created))
      .limit(100)
  );
});

const resolveEmbeddings = Effect.fn("Job.resolveEmbeddings")(function* (
  row: Document,
  structured: Structured[]
) {
  const { db } = yield* Database;
  const { config } = yield* Settings;
  const savedChunks = yield* databaseQuery(() =>
    db.select().from(chunks).where(eq(chunks.doc, row.id))
  );

  const previous = yield* Schema.decodeUnknownEffect(Schema.Array(chunk))(
    savedChunks.map((c) => c.data)
  );

  if (row.mode === "metadata" && previous.length) {
    return { chunks: previous, degraded: false };
  }

  yield* advance(row, "indexing");
  const reusable = row.mode === "embeddings" ? [] : previous;
  // Keep the last usable index if the native process cannot rebuild it.
  return yield* embed(structured, reusable, config).pipe(
    Effect.orElseSucceed(() => ({ chunks: previous, degraded: true }))
  );
});

type Analysis = Effect.Success<ReturnType<typeof analyze>>;

const classifyDocument = Effect.fn("Job.classify")(function* (
  row: Document,
  { pages: structured, info }: Analysis,
  first: Chunk | undefined
) {
  const { config, labels } = yield* Settings;
  const enabled = config.LOCAL_LLM === "1";
  yield* advance(row, "classifying");

  const history = yield* loadHistory(row);
  const matches = yield* matchDocuments(info, row.hash, first, history);
  const examples =
    first?.vector && info.candidates.length !== 1
      ? yield* labels.pipe(Effect.orElseSucceed(() => []))
      : [];
  const decision = yield* resolveKind(
    info,
    first,
    matches.neighbors,
    structured,
    enabled ? llama : undefined,
    examples
  );

  const generated = enabled ? yield* infer(llama, structured) : null;

  const values = yield* Schema.decodeUnknownEffect(
    Schema.Struct({
      tags: Schema.Array(Schema.String),
      issuer: Schema.NullOr(Schema.String),
    })
  )(generated?.values).pipe(
    Effect.orElseSucceed(() => ({ tags: [], issuer: null }))
  );

  const result = {
    ...info,
    analysis: {
      mime: row.mime,
      bytes: structured[0].metadata.bytes,
      pageCount: structured.length,
      textLayer: structured.some((p) => p.method === "native"),
      encrypted: false,
      modelRevision: config.MODEL_REVISION,
    },
    ...matches,
    kind: decision.kind,
    decision,
    generated,
  };

  return {
    result,
    labels: [...new Set(values.tags)],
    dates: info.deadlines,
    issuer: values.issuer,
  };
});

const retainAnalysis = Effect.fn("Job.retainAnalysis")(function* (
  row: Document
) {
  const { db } = yield* Database;
  yield* databaseQuery(() =>
    db
      .update(documents)
      .set({
        status: "partial",
        stage: null,
        reason: "model",
        touched: new Date(),
      })
      .where(current(row))
  );
});

const processDocument = Effect.fn("Job.processDocument")(function* (
  row: Document
) {
  const { db } = yield* Database;
  const { config, version } = yield* Settings;
  const { input, cached } = yield* readPages(row);
  const analysis = yield* analyze(input);
  if (!cached) {
    yield* savePages(row, version, analysis.pages);
  }

  const [existing] = yield* databaseQuery(() =>
    db
      .select({ result: metadata.result })
      .from(metadata)
      .where(eq(metadata.doc, row.id))
  );
  const prior = existing?.result;
  const hasGenerated = Boolean(
    prior &&
      typeof prior === "object" &&
      "generated" in prior &&
      prior.generated
  );
  const needsModel = config.LOCAL_LLM === "1";
  const { chunks: vectors, degraded } = yield* resolveEmbeddings(
    row,
    analysis.pages
  );

  if (row.mode === "embeddings" && existing && cached) {
    if (degraded) {
      return yield* Effect.fail(
        new EmbeddingUnavailable({ message: "Embedding unavailable" })
      );
    }

    // Rebuilding vectors cannot recover missing model metadata.
    yield* advance(row, "saving");
    return yield* saveIndex(row, vectors, {
      partial: needsModel && !hasGenerated,
    });
  }

  const classification = yield* classifyDocument(row, analysis, vectors[0]);
  const missingModel = needsModel && !classification.result.generated;
  if (missingModel && cached && hasGenerated) {
    return yield* retainAnalysis(row);
  }

  yield* advance(row, "saving");
  const store = yield* Storage;
  yield* store.put(
    pathFor(row, "processed"),
    Buffer.from(JSON.stringify(classification.result))
  );
  yield* saveIndex(row, vectors, {
    partial: degraded || missingModel,
    analysis: classification,
  });
});

export const processJob = Effect.fn("Job.process", {
  root: true,
  kind: "consumer",
})(function* (payload: unknown, last: boolean) {
  const ticket = yield* Schema.decodeUnknownEffect(job)(payload).pipe(
    Effect.tapError(() => Effect.logWarning("Job rejected"))
  );
  const { db } = yield* Database;
  const { config } = yield* Settings;

  const [row] = yield* databaseQuery(() =>
    db
      .update(documents)
      .set({ status: "running", stage: "reading", touched: new Date() })
      .where(current(ticket))
      .returning()
  );

  if (!row) {
    return;
  }

  yield* processDocument(row).pipe(
    Effect.timeout(config.TIMEOUT_SECONDS * 1000),
    Effect.tap(() => Effect.logInfo("Job completed")),
    Effect.catch((error) =>
      Effect.gen(function* () {
        const reason =
          error instanceof ExtractionFailed
            ? error.reason
            : error instanceof InvalidDocument
              ? "invalid"
              : null;

        yield* databaseQuery(() =>
          db
            .update(documents)
            .set({
              status: reason || last ? "failed" : "queued",
              stage: null,
              reason: reason ?? "processing",
              touched: new Date(),
            })
            .where(current(row))
        );

        yield* reason || last
          ? Effect.logError("Job failed")
          : Effect.logWarning("Job retry scheduled");
        if (!reason) {
          return yield* Effect.fail(
            new ProcessingFailed({ message: "Processing failed" })
          );
        }
      })
    )
  );
});
