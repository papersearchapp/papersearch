import { expect, spyOn, test } from "bun:test";
import * as ai from "@papersearch/ai";
import { ConfigProvider, Effect } from "effect";
import { TestClock } from "effect/testing";
import { Settings } from "../src/settings";

const settings = (values: Record<string, string>) =>
  Effect.provideService(
    Settings.make,
    ConfigProvider.ConfigProvider,
    ConfigProvider.fromEnvRecord(values)
  );

test("processing defaults apply only to missing settings", async () => {
  const { config } = await Effect.runPromise(settings({}));
  expect(config.CONCURRENCY).toBe(1);
  expect(config.PROFILE).toBe("standard");

  for (const value of ["0", "9", "1.5", "bad"]) {
    const exit = await Effect.runPromiseExit(settings({ CONCURRENCY: value }));
    expect(exit._tag).toBe("Failure");
  }
});

test("label cache retries failures and incomplete vectors, then keeps complete results", async () => {
  let attempts = 0;
  const encode = spyOn(ai, "embedTexts").mockImplementation((texts) =>
    Effect.try(() => {
      attempts++;
      if (attempts === 1) {
        throw new Error("temporarily unavailable");
      }
      return texts.map((content, index) => ({
        content,
        key: String(index),
        contentHash: String(index),
        tokenCount: 1,
        chunkIndex: index,
        pageStart: index + 1,
        pageEnd: index + 1,
        sourceBlockIds: [],
        vector: attempts === 2 && index === 0 ? undefined : [1],
      }));
    })
  );
  try {
    await Effect.runPromise(
      Effect.gen(function* () {
        const { labels } = yield* settings({});
        expect((yield* Effect.exit(labels))._tag).toBe("Failure");
        yield* TestClock.adjust("29 seconds");
        expect((yield* Effect.exit(labels))._tag).toBe("Failure");
        expect(attempts).toBe(1);

        yield* TestClock.adjust("1 second");
        const incomplete = yield* labels;
        yield* TestClock.adjust("30 seconds");
        const complete = yield* labels;
        expect(complete.length).toBe(incomplete.length + 1);
        yield* TestClock.adjust("1 day");
        expect(yield* labels).toBe(complete);
        expect(attempts).toBe(3);
      }).pipe(Effect.provide(TestClock.layer()))
    );
  } finally {
    encode.mockRestore();
  }
});
