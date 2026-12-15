import { Config, Effect } from "effect";
import { api } from "./app";
import { runtime } from "./runtime";

const abort = new AbortController();
process.once("SIGINT", () => abort.abort());
process.once("SIGTERM", () => abort.abort());

const exit = await Effect.runPromiseExit(
  Effect.gen(function* () {
    const hostname = yield* Config.String("BIND_HOST").pipe(
      Config.withDefault("127.0.0.1")
    );
    const port = yield* Config.Port("PORT").pipe(Config.withDefault(43_172));
    yield* Effect.acquireRelease(
      Effect.sync(() =>
        Bun.serve({
          hostname,
          port,
          fetch: api.fetch,
          idleTimeout: 60,
          maxRequestBodySize: 101_000_000,
        })
      ),
      (server) => Effect.promise(() => server.stop())
    );
    return yield* Effect.never;
  }).pipe(
    Effect.scoped,
    Effect.ensuring(Effect.promise(() => runtime.dispose()))
  ),
  { signal: abort.signal }
);
if (exit._tag === "Failure" && !abort.signal.aborted) {
  console.error("API startup failed");
  process.exitCode = 1;
}
