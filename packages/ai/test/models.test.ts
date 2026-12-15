import { expect, test } from "bun:test";
import { Effect } from "effect";
import { analyze, cosine, embedTexts, infer, llama } from "../src/index";

const config = { MODELS: "/models", MODEL_REVISION: "761b726" };
test.skipIf(!process.env.TEST_E5)(
  "offline multilingual E5 ranks invoice ahead of unrelated passage",
  () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const [query] = yield* embedTexts(["invoice due date"], config, true);
        const [a, b] = yield* embedTexts(
          [
            "Die Rechnung ist bis zum 15. Dezember zu bezahlen.",
            "Recipe for strawberry cake with ice cream.",
          ],
          config
        );
        expect(query.dimensions).toBe(384);
        expect(cosine(query, query)).toBeCloseTo(1, 4);
        expect(cosine(query, a) ?? 0).toBeGreaterThan(cosine(query, b) ?? 0);
      })
    ),
  65_000
);
test.skipIf(!process.env.TEST_QWEN)(
  "local structured inference returns a grounded field",
  () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const { pages } = yield* analyze([
          {
            number: 1,
            method: "native",
            confidence: null,
            metadata: {},
            words: [],
            raw: "Invoice\nIssuer: Northwind\nAmount: 25 EUR",
          },
        ]);
        const result = yield* infer(llama, pages, {
          type: "object",
          properties: { issuer: { type: "string" } },
          required: ["issuer"],
          additionalProperties: false,
        });
        expect(result?.values).toEqual({ issuer: "Northwind" });
      })
    ),
  170_000
);
