import { expect, test } from "bun:test";
import { Cause, Data, Effect, Exit } from "effect";
import { TransactionFailed } from "../src/error";
import {
  Database,
  databaseQuery,
  QueryFailed,
  transaction,
} from "../src/index";

class Superseded extends Data.TaggedError("Superseded") {}

function fixture(failCommit = false) {
  const events: string[] = [];
  const db = {
    async transaction<A>(work: (tx: object) => Promise<A>) {
      try {
        const result = await work({});
        if (failCommit) {
          throw new Error("driver");
        }
        events.push("commit");
        return result;
      } catch (error) {
        events.push("rollback");
        throw error;
      }
    },
  };
  return {
    events,
    provide: Effect.provideService(Database, {
      db: db as Database["Service"]["db"],
    }),
  };
}

test("successful work commits and returns its result", async () => {
  const { provide, events } = fixture();
  const work = transaction(() => Effect.succeed(42));
  expect(await Effect.runPromise(work.pipe(provide))).toBe(42);
  expect(events).toEqual(["commit"]);
});

test("domain failures survive a rollback", async () => {
  const { provide, events } = fixture();
  const error = new Superseded();
  const work = transaction(() => Effect.fail(error));
  expect(await Effect.runPromise(work.pipe(provide, Effect.flip))).toBe(error);
  expect(events).toEqual(["rollback"]);
});

test("a defect rolls back and stays a defect", async () => {
  const { provide, events } = fixture();
  const defect = new Error("test");
  const work = transaction(() => Effect.die(defect));
  const exit = await Effect.runPromiseExit(work.pipe(provide));
  expect(Exit.isFailure(exit) && Cause.hasDies(exit.cause)).toBe(true);
  expect(events).toEqual(["rollback"]);
});

test("driver errors become TransactionFailed", async () => {
  const { provide } = fixture(true);
  const work = transaction(() => Effect.succeed(42));
  const error = await Effect.runPromise(work.pipe(provide, Effect.flip));
  expect(error).toBeInstanceOf(TransactionFailed);
});

test("a query failure rolls back without exposing driver details", async () => {
  const { provide, events } = fixture();
  const work = transaction(() =>
    databaseQuery(() => Promise.reject(new Error("private query parameters")))
  );
  const error = await Effect.runPromise(work.pipe(provide, Effect.flip));
  expect(error).toBeInstanceOf(QueryFailed);
  expect(JSON.stringify(error)).not.toContain("private query parameters");
  expect(events).toEqual(["rollback"]);
});
