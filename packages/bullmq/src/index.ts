import { Redis, RedisLive } from "@papersearch/redis";
import { createIORedisClient, Queue, Worker } from "bullmq";
import { Config, Context, Effect, Layer, Schema } from "effect";
import { BrokerUnavailable, JobFailed } from "./error";

const name = "papersearch-v1";

export class Broker extends Context.Service<Broker>()("papersearch/Broker", {
  make: Effect.gen(function* () {
    const redis = yield* Redis;
    const connection = createIORedisClient(yield* redis.open());
    const attempts = yield* Config.schema(
      Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 10 })),
      "ATTEMPTS"
    ).pipe(Config.withDefault(3));

    const queue = yield* Effect.acquireRelease(
      Effect.try({
        try: () =>
          new Queue<unknown>(name, {
            connection,
            defaultJobOptions: {
              attempts,
              backoff: { type: "exponential", delay: 3000 },
              removeOnComplete: 100,
              removeOnFail: 100,
            },
          }),
        catch: () => new BrokerUnavailable(),
      }),
      (q) => Effect.promise(() => q.close())
    );

    const fork = Effect.runForkWith(yield* Effect.context());
    queue.on("error", () => fork(Effect.logError("Queue connection failed")));
    const consume = Effect.fn("Broker.consume")(function* <R>(
      concurrency: number,
      processJob: (
        payload: unknown,
        last: boolean
      ) => Effect.Effect<void, unknown, R>
    ) {
      const context = yield* Effect.context<R>();
      const run = Effect.runPromiseWith(context);
      const workerConnection = createIORedisClient(yield* redis.open(null));

      yield* Effect.acquireRelease(
        Effect.try({
          try: () => {
            const worker = new Worker<unknown>(
              name,
              (j) =>
                run(
                  processJob(
                    j.data,
                    j.attemptsMade + 1 >= (j.opts.attempts ?? 1)
                  ).pipe(
                    // BullMQ persists rejections and stacks in Redis.
                    Effect.catchCause(() => Effect.fail(new JobFailed()))
                  )
                ),
              { connection: workerConnection, concurrency }
            );

            worker.on("error", () =>
              fork(Effect.logError("Worker connection failed"))
            );
            return worker;
          },
          catch: () => new BrokerUnavailable(),
        }),
        (worker) => Effect.promise(() => worker.close())
      );
    });
    return { queue, consume };
  }),
}) {
  static readonly layer = Layer.effect(this, this.make);
}
export const BrokerLive = Broker.layer.pipe(Layer.provide(RedisLive));
