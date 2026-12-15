import { Effect, Schema } from "effect";
import type { analyze, Structured } from "./analyze";
import { categories } from "./analyze";
import { embed } from "./native";
import type { Chunk, LLMProvider } from "./providers";
import { chunk, cosine, related } from "./providers";

type Signals = Effect.Success<ReturnType<typeof analyze>>["info"];

const prior = Schema.Struct({
  id: Schema.String,
  hash: Schema.String,
  textHash: Schema.String,
  simhash: Schema.String,
  kind: Schema.String,
  references: Schema.Array(Schema.String),
  first: Schema.NullOr(chunk),
});

export const matchDocuments = Effect.fn("AI.matchDocuments")(function* (
  info: Signals,
  hash: string,
  first: Chunk | undefined,
  history: unknown[]
) {
  const references = info.fields
    .filter((f) => ["invoice", "contract", "reference"].includes(f.type))
    .map((f) => f.original);
  const neighbors: (ReturnType<typeof related> & {
    id: string;
    kind: string;
  })[] = [];

  for (const value of history) {
    // Skip incompatible entries from older indexes while retaining valid neighbors.
    const result = yield* Schema.decodeUnknownEffect(prior)(value).pipe(
      Effect.option
    );
    if (result._tag === "None") {
      continue;
    }
    const b = result.value;
    const similarity = first && b.first ? cosine(first, b.first) : null;
    const signals = related(
      { ...info, hash },
      b,
      b.references.some((v) => references.includes(v)),
      similarity ?? undefined
    );
    if (signals.relation) {
      neighbors.push({ id: b.id, kind: b.kind, ...signals });
    }
  }

  return {
    references,
    neighbors: neighbors.sort((a, b) => a.distance - b.distance).slice(0, 10),
  };
});

export function rankExamples(
  query: Chunk,
  examples: { kind: string; vector: Chunk }[]
) {
  const scores: { kind: string; method: "cosine"; score: number }[] = [];

  for (const example of examples) {
    const score = cosine(query, example.vector);
    if (score !== null) {
      scores.push({ kind: example.kind, method: "cosine", score });
    }
  }

  return scores.sort((a, b) => b.score - a.score);
}

export const resolveKind = Effect.fn("AI.resolveKind")(function* (
  info: Signals,
  first: Chunk | undefined,
  neighbors: Effect.Success<ReturnType<typeof matchDocuments>>["neighbors"],
  pages: Structured[],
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
    const output = yield* provider
      .generate(
        JSON.stringify({
          task: "Classify using a verbatim supporting quote",
          text: pages[0]?.normalized.slice(0, 2000),
        }),
        schema
      )
      .pipe(Effect.orElseSucceed(() => null));
    const decision = Schema.Struct({
      kind: Schema.Literals(kinds),
      quote: Schema.String.check(Schema.isMinLength(4)),
    });
    const parsed = Schema.decodeUnknownOption(decision)(output);

    if (
      parsed._tag === "Some" &&
      pages[0]?.normalized.includes(parsed.value.quote)
    ) {
      return { ...parsed.value, method: "llm", page: 1, scores };
    }
  }

  return { kind: "Other", method: "ambiguous", scores };
});

export const embedTexts = Effect.fn("AI.embedTexts")(function* (
  texts: string[],
  config: object,
  query = false
) {
  const pages = texts.map((text, index) => ({
    number: index + 1,
    blocks: [{ id: String(index), text, type: "paragraph" }],
  }));
  const output = yield* embed(pages, [], { ...config, query });
  return output.chunks;
});
