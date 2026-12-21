import { Config, Context, Effect, Layer, Redacted, Schema } from "effect";
import { Redis as RedisClient } from "ioredis";
import { RedisUnavailable } from "./error";

export class Redis extends Context.Service<Redis>()("papersearch/Redis", {
  make: Effect.gen(function* () {
    const redisUrl = yield* Config.schema(
      Schema.Redacted(
        Schema.String.check(
          Schema.isPattern(/^rediss?:/u),
          Schema.makeFilter((value) => URL.canParse(value))
        )
      ),
      "REDIS_URL"
    );

    const open = Effect.fn("Redis.open")(function* (
      maxRetriesPerRequest: number | null = 1
    ) {
      return yield* Effect.acquireRelease(
        Effect.try({
          try: () =>
            new RedisClient(Redacted.value(redisUrl), {
              lazyConnect: true,
              maxRetriesPerRequest,
            }),
          catch: () => new RedisUnavailable(),
        }),
        (client) => Effect.sync(() => client.disconnect())
      );
    });
    return { open };
  }),
}) {
  static readonly layer = Layer.effect(this, this.make);
}
export const RedisLive = Redis.layer;
