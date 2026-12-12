import { z } from "zod";
import type { analyze, Structured } from "./analyze";
import { categories } from "./analyze";
import { embed } from "./native";
import type { Chunk, LLMProvider } from "./providers";
import { chunk, cosine, related } from "./providers";

type Signals = ReturnType<typeof analyze>["info"];
const prior = z.object({
  id: z.string(),
  hash: z.string(),
  textHash: z.string(),
  simhash: z.string(),
  kind: z.string(),
  references: z.array(z.string()),
  first: chunk.nullable(),
});
export function matchDocuments(
  info: Signals,
  hash: string,
  first: Chunk | undefined,
  history: unknown[]
) {
  const references = info.fields
    .filter((f) => ["invoice", "contract", "reference"].includes(f.type))
    .map((f) => f.original);
  const neighbors = history.flatMap((value) => {
    const result = prior.safeParse(value);
    if (!result.success) {
      return [];
    }
    const b = result.data;
    const similarity = first && b.first ? cosine(first, b.first) : null;
    const signals = related(
      { ...info, hash },
      b,
      b.references.some((v) => references.includes(v)),
      similarity ?? undefined
    );
    return signals.relation ? [{ id: b.id, kind: b.kind, ...signals }] : [];
  });
  return {
    references,
    neighbors: neighbors.sort((a, b) => a.distance - b.distance).slice(0, 10),
  };
}
export function rankExamples(
  query: Chunk,
  examples: { kind: string; vector: Chunk }[]
) {
  return examples
    .flatMap((e) => {
      const score = cosine(query, e.vector);
      return score === null ? [] : [{ kind: e.kind, method: "cosine", score }];
    })
    .sort((a, b) => b.score - a.score);
}
export async function resolveKind(
  info: Signals,
  first: Chunk | undefined,
  neighbors: ReturnType<typeof matchDocuments>["neighbors"],
  pages: Structured[],
  signal: AbortSignal,
  provider?: LLMProvider,
  examples: { kind: string; vector: Chunk }[] = []
) {
  const [best, second] = info.candidates;
  if (best && (!second || best.hits.length > second.hits.length)) {
    return { kind: best.kind, method: "keyword" };
  }
  const scores = first ? rankExamples(first, examples) : [];
  if (
    scores[0] &&
    scores[0].score > 0.8 &&
    scores[0].score - (scores[1]?.score ?? 0) > 0.03
  ) {
    return { ...scores[0], scores };
  }
  const similar = neighbors.find(
    (n) =>
      n.kind !== "Other" &&
      (n.relation === "rescan" || (n.similarity ?? 0) > 0.93)
  );
  if (similar) {
    return { kind: similar.kind, method: "example", id: similar.id, scores };
  }
  if (provider) {
    const kinds = Object.keys(categories);
    const schema = {
      type: "object",
      properties: {
        kind: { type: "string", enum: kinds },
        quote: { type: "string" },
      },
      required: ["kind", "quote"],
      additionalProperties: false,
    };
    const output = await provider
      .generate(
        JSON.stringify({
          task: "Classify using a verbatim supporting quote",
          text: pages[0]?.normalized.slice(0, 2000),
        }),
        schema,
        signal
      )
      .catch(() => null);
    const parsed = z
      .object({ kind: z.enum(kinds), quote: z.string().min(4) })
      .safeParse(output);
    if (parsed.success && pages[0]?.normalized.includes(parsed.data.quote)) {
      return { ...parsed.data, method: "llm", page: 1, scores };
    }
  }
  return { kind: "Other", method: "ambiguous", scores };
}
export async function embedTexts(
  texts: string[],
  config: object,
  signal: AbortSignal,
  query = false
) {
  const pages = texts.map((text, index) => ({
    number: index + 1,
    blocks: [{ id: String(index), text, type: "paragraph" }],
  }));
  const output = await embed(pages, [], { ...config, query }, signal);
  return output.chunks;
}
