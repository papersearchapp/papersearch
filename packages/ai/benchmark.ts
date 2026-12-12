import { z } from "zod";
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

const fixture = z.object({
  path: z.string(),
  kind: z.string(),
  terms: z.array(z.string()),
  fields: z.array(z.string()),
  query: z.string().optional(),
});
const manifest = z.array(fixture).parse(await Bun.file(process.argv[2]).json());
const config = {
  TEMP_MB: 240,
  MAX_PAGES: 80,
  MAX_PIXELS: 20_000_000,
  OCR_LANG: "deu+eng",
  MODELS: "/models",
  MODEL_REVISION: "benchmark",
};
const index: import("./providers").Chunk[][] = [];
const ratio = (hits: number, total: number) => (total ? hits / total : null);
for (const [i, sample] of manifest.entries()) {
  const signal = AbortSignal.timeout(600_000);
  const bytes = Buffer.from(await Bun.file(sample.path).arrayBuffer());
  const start = performance.now();
  const cpu = process.cpuUsage();
  const mime = identify(bytes);
  if (!mime) {
    throw new Error("Unsupported benchmark file");
  }
  const parsed = await parseFile(bytes, mime, config, signal);
  const extraction = performance.now();
  const { info, pages } = analyze(parsed.pages);
  const normalized = pages.map((p) => p.normalized).join("\n");
  const vectorsAt = performance.now();
  const { chunks } = await embed(pages, [], config, signal);
  index.push(chunks);
  const modelAt = performance.now();
  const generated = process.env.TEST_QWEN
    ? await infer(llama, pages, signal)
    : null;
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
      llmMs: process.env.TEST_QWEN ? done - modelAt : null,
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
  const [query] = await embedTexts(
    [sample.query],
    config,
    AbortSignal.timeout(60_000),
    true
  );
  if (!query?.vector) {
    continue;
  }
  const ranked = index
    .map((chunks, k) => ({
      k,
      score: Math.max(...chunks.map((c) => cosine(query, c) ?? -1)),
    }))
    .sort((a, b) => b.score - a.score);
  console.info(
    JSON.stringify({ i, rank: 1 + ranked.findIndex((r) => r.k === i) })
  );
}
