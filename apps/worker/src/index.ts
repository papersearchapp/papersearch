import { Broker, BrokerLive } from "@papersearch/bullmq";
import { DatabaseLive } from "@papersearch/db";
import { StorageLive } from "@papersearch/storage";
import { telemetry } from "@papersearch/telemetry";
import { Effect, Layer } from "effect";
import { processJob } from "./processing";
import { recovery } from "./recovery";
import { Settings, SettingsLive } from "./settings";

const worker = Effect.gen(function* () {
  const { concurrency } = yield* Settings;

  yield* Effect.forkScoped(recovery);
  const { consume } = yield* Broker;
  yield* consume(concurrency, processJob);

  return yield* Effect.never;
});

const services = Layer.mergeAll(
  DatabaseLive,
  StorageLive,
  BrokerLive,
  SettingsLive
).pipe(Layer.provideMerge(telemetry("worker")));

const abort = new AbortController();
process.once("SIGINT", () => abort.abort());
process.once("SIGTERM", () => abort.abort());

const exit = await Effect.runPromiseExit(
  worker.pipe(Effect.scoped, Effect.provide(services)),
  { signal: abort.signal }
);

if (exit._tag === "Failure" && !abort.signal.aborted) {
  console.error("Worker startup failed");
  process.exitCode = 1;
}
