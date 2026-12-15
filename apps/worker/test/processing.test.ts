import { expect, spyOn, test } from "bun:test";
import * as ai from "@papersearch/ai";
import { chunks, Database, metadata, pages } from "@papersearch/db";
import { Storage } from "@papersearch/storage";
import { ConfigProvider, Effect } from "effect";
import type { Document } from "../src/persistence";
import { processJob } from "../src/processing";
import { Settings } from "../src/settings";

async function retryEmbeddings(model: "0" | "1", generated: object | null) {
  const settings = await Effect.runPromise(
    Settings.make.pipe(
      Effect.provideService(
        ConfigProvider.ConfigProvider,
        ConfigProvider.fromEnvRecord({ LOCAL_LLM: model })
      )
    )
  );
  const ticket = { id: crypto.randomUUID(), revision: 2 };
  const row: Partial<Document> = {
    ...ticket,
    version: settings.version,
    mode: "embeddings",
    status: "queued",
    reason: null,
  };
  const layout = {
    number: 1,
    raw: "test",
    method: "native",
    confidence: null,
    words: [],
    metadata: {},
  };
  const deleted: unknown[] = [];
  const db = {
    transaction: (work: (tx: object) => Promise<void>) => work(db),
    select: () => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === pages) {
            return { orderBy: () => Promise.resolve([{ layout }]) };
          }
          return Promise.resolve(
            table === metadata ? [{ result: { generated } }] : []
          );
        },
      }),
    }),
    update: () => ({
      set: (values: object) => ({
        where: () => ({
          returning: () => Promise.resolve([Object.assign(row, values)]),
        }),
      }),
    }),
    delete: (table: unknown) => ({
      where: () => Promise.resolve(deleted.push(table)),
    }),
  };

  const embedding = spyOn(ai, "embed").mockReturnValue(
    Effect.succeed({ chunks: [], degraded: false })
  );
  try {
    await Effect.runPromise(
      processJob(ticket, true).pipe(
        Effect.provideService(Settings, settings),
        Effect.provideService(Storage, {} as Storage["Service"]),
        Effect.provideService(Database, {
          db: db as unknown as Database["Service"]["db"],
        })
      )
    );
    expect(embedding).toHaveBeenCalledTimes(1);
    expect(deleted).toEqual([chunks]);
    return { status: row.status, reason: row.reason };
  } finally {
    embedding.mockRestore();
  }
}

test("an embeddings-only retry preserves missing model metadata as partial", async () => {
  expect(await retryEmbeddings("1", null)).toEqual({
    status: "partial",
    reason: "model",
  });
  expect(await retryEmbeddings("1", { values: {} })).toEqual({
    status: "ready",
    reason: null,
  });
  expect(await retryEmbeddings("0", null)).toEqual({
    status: "ready",
    reason: null,
  });
});
