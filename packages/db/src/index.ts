import { drizzle } from "drizzle-orm/postgres-js";
import { Cause, Context, Effect, Exit, Layer, Redacted } from "effect";
import postgres from "postgres";
import { QueryFailed, TransactionFailed } from "./error";
import { relations } from "./relations";
import { databaseUrl } from "./url";

export { and, desc, eq, gt, inArray, lt, ne, or, sql } from "drizzle-orm";
export { QueryFailed, TransactionFailed } from "./error";
export * as schema from "./schema";
export * from "./schema";

// Driver messages may contain SQL parameters. Keep them out of the error channel.
export const databaseQuery = <A>(execute: () => PromiseLike<A>) =>
  Effect.tryPromise({
    try: execute,
    catch: () => new QueryFailed(),
  }).pipe(Effect.tapError(() => Effect.logError("Database query failed")));

export class Database extends Context.Service<Database>()(
  "papersearch/Database",
  {
    make: Effect.gen(function* () {
      const url = yield* databaseUrl;
      const client = yield* Effect.acquireRelease(
        Effect.sync(() =>
          postgres(Redacted.value(url), { max: 6, onnotice: () => undefined })
        ),
        (sql) => Effect.promise(() => sql.end({ timeout: 5 }))
      );

      return { db: drizzle({ client, relations }) };
    }),
  }
) {
  static readonly layer = Layer.effect(this, this.make);
}
export const DatabaseLive = Database.layer;

type Db = Database["Service"]["db"];

type Transaction = Parameters<Parameters<Db["transaction"]>[0]>[0];

// Drizzle owns the transaction lifetime and rolls back when the callback rejects.
export const transaction = Effect.fn("Database.transaction")(function* <A, E>(
  work: (tx: Transaction) => Effect.Effect<A, E>
) {
  const { db } = yield* Database;
  const run = Effect.runPromiseExitWith(yield* Effect.context());
  // Reject with a private marker so Drizzle rolls back before we restore the cause.
  const rollback = new Error("Transaction aborted");
  let failure: Cause.Cause<E> | undefined;

  return yield* Effect.tryPromise({
    try: (signal) =>
      db.transaction(async (tx) => {
        const exit = await run(work(tx), { signal });
        if (Exit.isFailure(exit)) {
          failure = exit.cause;
          throw rollback;
        }
        return exit.value;
      }),
    catch: (error): Cause.Cause<E | TransactionFailed> =>
      error === rollback && failure
        ? failure
        : Cause.fail(new TransactionFailed()),
  }).pipe(Effect.catch(Effect.failCause));
});
