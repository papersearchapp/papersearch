import { Queue, Worker } from "bullmq";
import { Config, Context, Effect, Layer, Redacted, Schema } from "effect";
import { BrokerUnavailable, JobFailed } from "./error";

const name = "papersearch-v1";

const options = Effect.gen(function* () {
  const redisUrl = yield* Config.schema(
    Schema.Redacted(
      Schema.String.check(
        Schema.isPattern(/^rediss?:/u),
        Schema.makeFilter((value) => URL.canParse(value))
      )
    ),
    "REDIS_URL"
  );
  const url = new URL(Redacted.value(redisUrl));

  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: decodeURIComponent(url.password) || undefined,
    tls: url.protocol === "rediss:" ? {} : undefined,
  };
});

export class Broker extends Context.Service<Broker>()("papersearch/Broker", {
  make: Effect.gen(function* () {
    const connection = yield* options;
    const attempts = yield* Config.schema(
      Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 10 })),
      "ATTEMPTS"
    ).pipe(Config.withDefault(3));

    const queue = yield* Effect.acquireRelease(
      Effect.try({
        try: () =>
          new Queue<unknown>(name, {
            connection: { ...connection, maxRetriesPerRequest: 1 },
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
    return queue;
  }),
}) {
  static readonly layer = Layer.effect(this, this.make);
}
export const BrokerLive = Broker.layer;

export const consume = Effect.fn("Broker.consume")(function* <R>(
  concurrency: number,
  processJob: (
    payload: unknown,
    last: boolean
  ) => Effect.Effect<void, unknown, R>
) {
  const connection = yield* options;
  const context = yield* Effect.context<R>();
  const run = Effect.runPromiseWith(context);
  const fork = Effect.runForkWith(context);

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
          { connection, concurrency }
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
