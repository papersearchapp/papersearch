import { Config, Effect, Schema } from "effect";
import { UnsupportedBenchmarkFile } from "./error";
import {
  analyze,
  cosine,
  embed,
  embedTexts,
  identify,
  infer,
  llama,
  parseFile,
} from "./index";

const fixture = Schema.Struct({
  path: Schema.String,
  kind: Schema.String,
  terms: Schema.Array(Schema.String),
  fields: Schema.Array(Schema.String),
  query: Schema.optional(Schema.String),
});

const benchmark = Effect.gen(function* () {
  const data = yield* Effect.tryPromise(() => Bun.file(process.argv[2]).json());
  const manifest = yield* Schema.decodeUnknownEffect(Schema.Array(fixture))(
    data
  );

  const withModel = yield* Config.String("TEST_QWEN").pipe(
    Config.withDefault("")
  );

  const config = {
    TEMP_MB: 240,
    MAX_PAGES: 80,
    MAX_PIXELS: 20_000_000,
    OCR_LANG: "deu+eng",
    MODELS: "/models",
    MODEL_REVISION: "benchmark",
  };
  const index: (readonly import("./providers").Chunk[])[] = [];
  const ratio = (hits: number, total: number) => (total ? hits / total : null);

  for (const [i, sample] of manifest.entries()) {
    const bytes = Buffer.from(
      yield* Effect.tryPromise(() => Bun.file(sample.path).arrayBuffer())
    );
    const start = performance.now();
    const cpu = process.cpuUsage();
    const mime = yield* identify(bytes);
    if (!mime) {
      return yield* Effect.fail(
        new UnsupportedBenchmarkFile({ message: "Unsupported benchmark file" })
      );
    }
    const parsed = yield* parseFile(bytes, mime, config).pipe(
      Effect.timeout("10 minutes")
    );
    const extraction = performance.now();
    const { info, pages } = yield* analyze(parsed.pages);
    const normalized = pages.map((p) => p.normalized).join("\n");
    const vectorsAt = performance.now();
    const { chunks } = yield* embed(pages, [], config).pipe(
      Effect.timeout("10 minutes")
    );
    index.push(chunks);
    const modelAt = performance.now();
    const generated = withModel ? yield* infer(llama, pages) : null;
    const spent = process.cpuUsage(cpu);
    const done = performance.now();
    console.info(
      JSON.stringify({
        i,
        pages: pages.length,
        ocrPages: pages.filter((p) => p.method === "ocr").length,
        extractMs: extraction - start,
        perPageMs: (extraction - start) / pages.length,
        embeddingMs: modelAt - vectorsAt,
        llmMs: withModel ? done - modelAt : null,
        verifiedSources: generated?.sources.length,
        totalMs: done - start,
        bunCpuMicros: spent.user + spent.system,
        bunPeakRSS: process.resourceUsage().maxRSS,
        termRecall: ratio(
          sample.terms.filter((t) => normalized.includes(t)).length,
          sample.terms.length
        ),
        classificationCorrect: sample.kind === info.kind,
        fieldRecall: ratio(
          sample.fields.filter((value) =>
            info.fields.some((f) => f.original === value)
          ).length,
          sample.fields.length
        ),
      })
    );
  }

  for (const [i, sample] of manifest.entries()) {
    if (!sample.query) {
      continue;
    }
    const [query] = yield* embedTexts([sample.query], config, true).pipe(
      Effect.timeout("1 minute")
    );
    if (!query?.vector) {
      continue;
    }
    const ranked: { k: number; score: number }[] = [];
    for (const [k, chunks] of index.entries()) {
      const scores = chunks.map((c) => cosine(query, c));
      ranked.push({
        k,
        score: Math.max(...scores.map((score) => score ?? -1)),
      });
    }

    ranked.sort((a, b) => b.score - a.score);
    console.info(
      JSON.stringify({ i, rank: 1 + ranked.findIndex((r) => r.k === i) })
    );
  }
});

await Effect.runPromise(benchmark);
