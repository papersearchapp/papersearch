import type { Chunk } from "@papersearch/ai";
import {
  analyze,
  categories,
  chunk,
  digest,
  embed,
  embedTexts,
  identify,
  infer,
  llama,
  matchDocuments,
  parsed,
  parseFile,
  resolveKind,
} from "@papersearch/ai";
import { broker, consume } from "@papersearch/bullmq";
import { processing } from "@papersearch/config";
import { job } from "@papersearch/contracts";
import {
  and,
  chunks,
  correspondents,
  Database,
  database,
  deadlines,
  desc,
  documents,
  eq,
  inArray,
  lt,
  metadata,
  pages,
  sql,
  tags,
} from "@papersearch/db";
import { reconcile } from "@papersearch/queue";
import { pathFor, Storage, storage } from "@papersearch/storage";
import { Effect, Layer, ManagedRuntime } from "effect";

const config = processing.parse(process.env);
if (config.PROFILE === "lite") {
  config.MAX_PIXELS = Math.min(config.MAX_PIXELS, 10_000_000);
  config.MAX_PAGES = Math.min(config.MAX_PAGES, 40);
}
let prototypes: { kind: string; vector: Chunk }[] = [];
async function labelsForModel(signal: AbortSignal) {
  if (prototypes.length) {
    return prototypes;
  }
  const types = Object.entries(categories).filter(([, words]) => words.length);
  const output = await embedTexts(
    types.map(([k, words]) => [k, ...words].join(" ")),
    config,
    signal,
    true
  );
  prototypes = output
    .filter((v) => v.vector)
    .map((vector) => ({ kind: types[vector.pageStart - 1][0], vector }));
  return prototypes;
}

const concurrency = config.PROFILE === "performance" ? config.CONCURRENCY : 1;
const runtime = ManagedRuntime.make(Layer.mergeAll(database, storage, broker));
const resources = Effect.gen(function* () {
  return { db: (yield* Database).db, store: yield* Storage };
});
const { db, store } = await runtime.runPromise(resources);
const version = `1-${digest(JSON.stringify([config.OCR_LANG, config.MAX_PIXELS])).slice(0, 12)}`;
const strings = (value: unknown) =>
  Array.isArray(value)
    ? [...new Set(value.filter((x): x is string => typeof x === "string"))]
    : [];
async function processJob(
  payload: unknown,
  last: boolean,
  interrupt: AbortSignal
) {
  const { id, revision } = job.parse(payload);
  const signal = AbortSignal.any([
    interrupt,
    AbortSignal.timeout(config.TIMEOUT_SECONDS * 1000),
  ]);
  const match = and(
    eq(documents.id, id),
    eq(documents.revision, revision),
    inArray(documents.status, ["queued", "running"])
  );
  const [row] = await db
    .update(documents)
    .set({ status: "running", stage: "reading", touched: new Date() })
    .where(match)
    .returning();
  async function advance(stage: "indexing" | "classifying" | "saving") {
    signal.throwIfAborted();
    const result = await db
      .update(documents)
      .set({ stage, touched: new Date() })
      .where(match)
      .returning({ id: documents.id });
    if (!result.length) {
      throw new Error("Superseded job");
    }
  }
  if (!row) {
    return;
  }
  try {
    const saved =
      row.version === version && row.mode !== "ocr"
        ? await db
            .select()
            .from(pages)
            .where(eq(pages.doc, id))
            .orderBy(pages.number)
        : [];
    let input = saved.map((p) => parsed.parse(p.layout));
    if (!input.length) {
      const file = await runtime.runPromise(store.get(pathFor(row)), {
        signal,
      });
      if (digest(file) !== row.hash || identify(file) !== row.mime) {
        throw new Error("invalid");
      }
      const result = await parseFile(file, row.mime, config, signal);
      input = result.pages;
      await runtime.runPromise(
        store.put(pathFor(row, "thumbnail"), result.thumbnail),
        { signal }
      );
    }
    const { pages: structured, info } = analyze(input);
    if (!saved.length) {
      await db.transaction(async (tx) => {
        if (
          !(
            await tx
              .update(documents)
              .set({ preview: true, version, mode: "all" })
              .where(match)
              .returning()
          ).length
        ) {
          throw new Error("stale");
        }
        await tx.delete(pages).where(eq(pages.doc, id));
        await tx.insert(pages).values(
          structured.map((p) => ({
            doc: id,
            number: p.number,
            normalized: p.normalized,
            raw: p.raw,
            layout: p,
          }))
        );
      });
    }
    const [existing] = await db
      .select({ result: metadata.result })
      .from(metadata)
      .where(eq(metadata.doc, id));
    const previous = (
      await db.select().from(chunks).where(eq(chunks.doc, id))
    ).map((c) => chunk.parse(c.data));
    let vectors: Chunk[] = previous;
    let partial = false;
    if (row.mode !== "metadata" || !previous.length) {
      await advance("indexing");
      try {
        const semantic = await embed(
          structured,
          row.mode === "embeddings" ? [] : previous,
          config,
          signal
        );
        vectors = semantic.chunks;
        partial = semantic.degraded;
      } catch {
        partial = true;
      }
    }
    if (row.mode === "embeddings" && existing && saved.length) {
      if (partial) {
        throw new Error("Embedding unavailable");
      }
      await advance("saving");
      await db.transaction(async (tx) => {
        const [claimed] = await tx
          .update(documents)
          .set({
            status: "ready",
            stage: null,
            reason: null,
            touched: new Date(),
          })
          .where(match)
          .returning();
        if (!claimed) {
          return;
        }
        await tx.delete(chunks).where(eq(chunks.doc, id));
        for (let start = 0; start < vectors.length; start += 100) {
          await tx
            .insert(chunks)
            .values(
              vectors
                .slice(start, start + 100)
                .map((c) => ({ doc: id, key: c.key, data: c }))
            );
        }
      });
      return;
    }
    await advance("classifying");
    const enabled = config.LOCAL_LLM === "1";
    const history = await db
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
      .where(and(eq(documents.space, row.space), sql`${documents.id}<>${id}`))
      .orderBy(desc(documents.created))
      .limit(100);
    const matches = matchDocuments(info, row.hash, vectors[0], history);
    const examples =
      vectors[0]?.vector && info.candidates.length !== 1
        ? await labelsForModel(signal).catch(() => [])
        : [];
    const decision = await resolveKind(
      info,
      vectors[0],
      matches.neighbors,
      structured,
      signal,
      enabled ? llama : undefined,
      examples
    );
    const generated = enabled ? await infer(llama, structured, signal) : null;
    if (
      enabled &&
      !generated &&
      saved.length &&
      existing?.result &&
      typeof existing.result === "object" &&
      "generated" in existing.result &&
      existing.result.generated
    ) {
      await db
        .update(documents)
        .set({
          status: "partial",
          stage: null,
          reason: "model",
          touched: new Date(),
        })
        .where(match);
      return;
    }
    if (enabled && !generated) {
      partial = true;
    }
    const values = generated?.values;
    const labels =
      values && typeof values === "object" && "tags" in values
        ? strings(values.tags)
        : [];
    const issuer =
      values &&
      typeof values === "object" &&
      "issuer" in values &&
      typeof values.issuer === "string"
        ? values.issuer
        : null;
    const result = {
      ...info,
      analysis: {
        mime: row.mime,
        bytes: input[0].metadata.bytes,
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
    await advance("saving");
    await runtime.runPromise(
      store.put(pathFor(row, "processed"), Buffer.from(JSON.stringify(result))),
      { signal }
    );
    await db.transaction(async (tx) => {
      if (
        !(
          await tx
            .update(documents)
            .set({
              status: partial ? "partial" : "ready",
              stage: null,
              reason: partial ? "model" : null,
              touched: new Date(),
            })
            .where(match)
            .returning()
        ).length
      ) {
        return;
      }
      for (const table of [chunks, tags, metadata, deadlines, correspondents]) {
        await tx.delete(table).where(eq(table.doc, id));
      }
      await tx.insert(metadata).values({ doc: id, result });
      if (vectors.length) {
        for (let start = 0; start < vectors.length; start += 100) {
          await tx
            .insert(chunks)
            .values(
              vectors
                .slice(start, start + 100)
                .map((c) => ({ doc: id, key: c.key, data: c }))
            );
        }
      }
      if (info.deadlines.length) {
        await tx
          .insert(deadlines)
          .values(info.deadlines.map((value) => ({ doc: id, value })));
      }
      if (labels.length) {
        await tx
          .insert(tags)
          .values(labels.map((value) => ({ doc: id, value })));
      }
      if (issuer) {
        await tx.insert(correspondents).values({ doc: id, value: issuer });
      }
    });
  } catch (error) {
    const reason =
      error instanceof Error &&
      ["invalid", "encrypted", "limits", "locked_or_corrupt"].includes(
        error.message
      )
        ? error.message
        : null;
    await db
      .update(documents)
      .set({
        status: reason || last ? "failed" : "queued",
        stage: null,
        reason: reason ?? "processing",
        touched: new Date(),
      })
      .where(match);
    if (!reason) {
      throw new Error("Processing failed");
    }
  }
}
async function recover() {
  await runtime.runPromise(reconcile);
  const stale = await db
    .select()
    .from(documents)
    .where(
      and(
        eq(documents.status, "uploading"),
        lt(documents.touched, new Date(Date.now() - 3_600_000))
      )
    );
  for (const row of stale) {
    await runtime.runPromise(store.remove(pathFor(row)));
    await db
      .delete(documents)
      .where(and(eq(documents.id, row.id), eq(documents.status, "uploading")));
  }
  await Bun.write("/tmp/papersearch-health", String(Date.now()));
}
const tick = () => recover().catch(() => console.error("Recovery unavailable"));
await tick();
const timer = setInterval(tick, 20_000);
const worker = Effect.scoped(
  Effect.flatMap(
    consume(concurrency, (payload, last) =>
      Effect.tryPromise({
        try: (signal) => processJob(payload, last, signal),
        catch: () => new Error("Processing failed"),
      })
    ),
    () => Effect.never
  )
);
const abort = new AbortController();
process.once("SIGINT", () => abort.abort());
process.once("SIGTERM", () => abort.abort());
await Effect.runPromiseExit(worker, { signal: abort.signal });
clearInterval(timer);
await runtime.dispose();
