import { expect, test } from "bun:test";
import { analyze, cosine, embedTexts, infer, llama } from "./index";

const config = { MODELS: "/models", MODEL_REVISION: "761b726" };
test.skipIf(!process.env.TEST_E5)(
  "offline multilingual E5 ranks invoice ahead of unrelated passage",
  async () => {
    const signal = AbortSignal.timeout(60_000);
    const [query] = await embedTexts(
      ["invoice due date"],
      config,
      signal,
      true
    );
    const [a, b] = await embedTexts(
      [
        "Die Rechnung ist bis zum 15. Dezember zu bezahlen.",
        "Recipe for strawberry cake with ice cream.",
      ],
      config,
      signal
    );
    expect(query.dimensions).toBe(384);
    expect(cosine(query, query)).toBeCloseTo(1, 4);
    expect(cosine(query, a) ?? 0).toBeGreaterThan(cosine(query, b) ?? 0);
  },
  65_000
);
test.skipIf(!process.env.TEST_QWEN)(
  "local structured inference returns a grounded field",
  async () => {
    const { pages } = analyze([
      {
        number: 1,
        method: "native",
        confidence: null,
        metadata: {},
        words: [],
        raw: "Invoice\nIssuer: Northwind\nAmount: 25 EUR",
      },
    ]);
    const result = await infer(llama, pages, AbortSignal.timeout(160_000), {
      type: "object",
      properties: { issuer: { type: "string" } },
      required: ["issuer"],
      additionalProperties: false,
    });
    expect(result?.values).toEqual({ issuer: "Northwind" });
  },
  170_000
);
