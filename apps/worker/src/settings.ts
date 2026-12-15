import { categories, digest, embedTexts } from "@papersearch/ai";
import { Config, Context, Duration, Effect, Exit, Layer, Schema } from "effect";

const positive = (
  key: string,
  fallback: number,
  max = Number.MAX_SAFE_INTEGER
) =>
  Config.schema(
    Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: max })),
    key
  ).pipe(Config.withDefault(fallback));

const processing = Config.all({
  LOCAL_LLM: Config.Literals(["0", "1"], "LOCAL_LLM").pipe(
    Config.withDefault("0")
  ),
  PROFILE: Config.Literals(["lite", "standard", "performance"], "PROFILE").pipe(
    Config.withDefault("standard")
  ),
  CONCURRENCY: positive("CONCURRENCY", 1, 8),
  TIMEOUT_SECONDS: positive("TIMEOUT_SECONDS", 600),
  MAX_PAGES: positive("MAX_PAGES", 80),
  MAX_PIXELS: positive("MAX_PIXELS", 20_000_000),
  TEMP_MB: positive("TEMP_MB", 240),
  OCR_LANG: Config.schema(
    Schema.String.check(Schema.isPattern(/^[a-z+_]+$/u)),
    "OCR_LANG"
  ).pipe(Config.withDefault("deu+eng")),
  MODELS: Config.String("MODELS").pipe(Config.withDefault("/models")),
  MODEL_REVISION: Config.String("MODEL_REVISION").pipe(Config.withDefault("1")),
});

const types = Object.entries(categories).filter(([, words]) => words.length);

function cachedLabels(config: Effect.Success<typeof processing>) {
  const load = Effect.gen(function* () {
    const output = yield* embedTexts(
      types.map(([kind, words]) => [kind, ...words].join(" ")),
      config,
      true
    );

    return output
      .filter((vector) => vector.vector)
      .map((vector) => ({ kind: types[vector.pageStart - 1][0], vector }));
  }).pipe(
    Effect.tapError(() =>
      Effect.logWarning("Classification examples unavailable")
    )
  );

  // Reuse complete examples for the worker lifetime. A native failure can also
  // return an incomplete set of vectors, so retry both cases after a cooldown.
  return Effect.cachedWithTTL(load, (exit) =>
    Exit.isSuccess(exit) && exit.value.length === types.length
      ? Duration.infinity
      : Duration.seconds(30)
  );
}

export class Settings extends Context.Service<Settings>()(
  "papersearch/Settings",
  {
    make: Effect.gen(function* () {
      const values = yield* processing;
      const config =
        values.PROFILE === "lite"
          ? {
              ...values,
              MAX_PIXELS: Math.min(values.MAX_PIXELS, 10_000_000),
              MAX_PAGES: Math.min(values.MAX_PAGES, 40),
            }
          : values;

      const hash = yield* digest(
        JSON.stringify([config.OCR_LANG, config.MAX_PIXELS])
      );

      const labels = yield* cachedLabels(config);

      return {
        config,
        labels,
        version: `1-${hash.slice(0, 12)}`,
        concurrency: config.PROFILE === "performance" ? config.CONCURRENCY : 1,
      };
    }),
  }
) {
  static readonly layer = Layer.effect(this, this.make);
}
export const SettingsLive = Settings.layer;
