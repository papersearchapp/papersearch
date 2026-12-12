import { connection } from "@papersearch/config";
import { Queue, Worker } from "bullmq";
import { Context, Effect, Layer } from "effect";

const name = "papersearch-v1";
function options() {
  const url = new URL(connection.parse(process.env).REDIS_URL);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: decodeURIComponent(url.password) || undefined,
    tls: url.protocol === "rediss:" ? {} : undefined,
  };
}
function connect() {
  const queue = new Queue<unknown>(name, {
    connection: { ...options(), maxRetriesPerRequest: 1 },
    defaultJobOptions: {
      attempts: connection.parse(process.env).ATTEMPTS,
      backoff: { type: "exponential", delay: 3000 },
      removeOnComplete: 100,
      removeOnFail: 100,
    },
  });
  queue.on("error", () => console.error("Queue connection failed"));
  return queue;
}
export class Broker extends Context.Service<
  Broker,
  ReturnType<typeof connect>
>()("Broker") {}
export const broker = Layer.effect(
  Broker,
  Effect.acquireRelease(Effect.sync(connect), (q) =>
    Effect.promise(() => q.close())
  )
);
export function consume(
  concurrency: number,
  processJob: (payload: unknown, last: boolean) => Effect.Effect<void, unknown>
) {
  return Effect.acquireRelease(
    Effect.sync(() => {
      const worker = new Worker<unknown>(
        name,
        (j) =>
          Effect.runPromise(
            processJob(j.data, j.attemptsMade + 1 >= (j.opts.attempts ?? 1))
          ),
        { connection: options(), concurrency }
      );
      worker.on("error", () => console.error("Worker connection failed"));
      return worker;
    }),
    (w) => Effect.promise(() => w.close())
  );
}
