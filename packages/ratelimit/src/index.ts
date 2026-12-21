import { Redis, RedisLive } from "@papersearch/redis";
import { Context, Effect, Layer, Schema } from "effect";
import { InvalidRateLimit, RateLimitUnavailable } from "./error";

export class RateLimit extends Context.Service<RateLimit>()(
  "papersearch/RateLimit",
  {
    make: Effect.gen(function* () {
      const redis = yield* Redis;
      const client = yield* redis.open();

      const positive = Schema.Int.check(Schema.isGreaterThan(0));
      const policy = Schema.Struct({
        key: Schema.NonEmptyString,
        limit: positive,
        windowMs: positive,
      });
      const reply = Schema.Tuple([
        Schema.Tuple([Schema.Null, positive]),
        Schema.Tuple([Schema.Null, Schema.Literals([0, 1])]),
        Schema.Tuple([
          Schema.Null,
          Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
        ]),
      ]);

      return {
        consume: Effect.fn("RateLimit.consume")(function* (
          input: typeof policy.Type
        ) {
          const { key, limit, windowMs } = yield* Schema.decodeUnknownEffect(
            policy
          )(input).pipe(Effect.mapError(() => new InvalidRateLimit()));
          const counter = `papersearch:ratelimit:${windowMs}:${limit}:${key}`;
          // NX keeps the original expiry even when a request is rejected.
          const result = yield* Effect.tryPromise({
            try: () =>
              client
                .multi()
                .incr(counter)
                .pexpire(counter, windowMs, "NX")
                .pttl(counter)
                .exec(),
            catch: () => new RateLimitUnavailable(),
          });
          const [[, count], , [, resetAfterMs]] =
            yield* Schema.decodeUnknownEffect(reply)(result).pipe(
              Effect.mapError(() => new RateLimitUnavailable())
            );

          return {
            allowed: count <= limit,
            remaining: Math.max(0, limit - count),
            resetAfterMs,
          };
        }),
      };
    }),
  }
) {
  static readonly layer = Layer.effect(this, this.make);
}
export const RateLimitLive = RateLimit.layer.pipe(Layer.provide(RedisLive));
