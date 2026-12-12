import { Identity, identity } from "@papersearch/auth";
import { broker } from "@papersearch/bullmq";
import { Database, database } from "@papersearch/db";
import { Storage, storage } from "@papersearch/storage";
import { Effect, Layer, ManagedRuntime } from "effect";
import { z } from "zod";
export const runtime = ManagedRuntime.make(
  Layer.mergeAll(identity.pipe(Layer.provideMerge(database)), storage, broker)
);
export const services = Effect.gen(function* () {
  return {
    db: (yield* Database).db,
    auth: (yield* Identity).auth,
    store: yield* Storage,
  };
});
export type Services = Effect.Success<typeof services>;
export class Problem extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 413 | 415 | 503,
    readonly code: string
  ) {
    super(code);
  }
}
export function run<A>(task: (s: Services) => Promise<A>) {
  return runtime.runPromise(
    Effect.flatMap(services, (s) =>
      Effect.tryPromise({
        try: () => task(s),
        catch: (error) =>
          error instanceof Problem
            ? error
            : error instanceof z.ZodError || error instanceof SyntaxError
              ? new Problem(400, "invalid")
              : new Problem(503, "unavailable"),
      })
    ).pipe(
      Effect.match({
        onSuccess: (value) => ({ ok: true as const, value }),
        onFailure: (error) => ({ ok: false as const, error }),
      })
    )
  );
}
