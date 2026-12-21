import { expect, test } from "bun:test";
import { ConfigProvider, Effect } from "effect";
import { RateLimit, RateLimitLive } from "../src";

test.skipIf(!process.env.REDIS_TEST_URL)(
  "enforces a shared window atomically and resets after expiry",
  async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const { consume } = yield* RateLimit;
        const policy = { key: crypto.randomUUID(), limit: 2, windowMs: 5000 };
        const results = yield* Effect.all(
          Array.from({ length: 10 }, () => consume(policy)),
          { concurrency: "unbounded" }
        );
        expect(results.filter((result) => result.allowed)).toHaveLength(2);
        expect(results.filter((result) => result.remaining === 1)).toHaveLength(
          1
        );
        yield* Effect.sleep(50);
        const rejected = yield* consume(policy);
        expect(rejected.allowed).toBe(false);
        expect(rejected.resetAfterMs).toBeLessThan(policy.windowMs);
        expect(results.every((result) => result.resetAfterMs <= 5000)).toBe(
          true
        );
        const short = {
          ...policy,
          key: crypto.randomUUID(),
          limit: 1,
          windowMs: 100,
        };
        expect((yield* consume(short)).allowed).toBe(true);
        expect((yield* consume(short)).allowed).toBe(false);
        yield* Effect.sleep(150);
        expect((yield* consume(short)).allowed).toBe(true);
      }).pipe(
        Effect.provide(RateLimitLive),
        Effect.provide(
          ConfigProvider.layer(
            ConfigProvider.fromUnknown({
              REDIS_URL: process.env.REDIS_TEST_URL,
            })
          )
        )
      )
    );
  }
);

test("rejects invalid policies before contacting Redis", async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const { consume } = yield* RateLimit;
      for (const input of [
        { key: "", limit: 1, windowMs: 100 },
        { key: "test", limit: 0, windowMs: 100 },
        { key: "test", limit: 1, windowMs: 0 },
      ]) {
        const error = yield* Effect.flip(consume(input));
        expect(error._tag).toBe("InvalidRateLimit");
      }
    }).pipe(
      Effect.provide(RateLimitLive),
      Effect.provide(
        ConfigProvider.layer(
          ConfigProvider.fromUnknown({ REDIS_URL: "redis://127.0.0.1:1" })
        )
      )
    )
  );
});
