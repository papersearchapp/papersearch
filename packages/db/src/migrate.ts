import { migrate } from "drizzle-orm/postgres-js/migrator";
import { Effect } from "effect";
import { Database, DatabaseLive } from "./index";

const migrateDatabase = Effect.gen(function* () {
  const { db } = yield* Database;
  yield* Effect.tryPromise(() =>
    migrate(db, {
      migrationsFolder: `${import.meta.dir}/../migrations`,
    })
  );
});

await Effect.runPromise(migrateDatabase.pipe(Effect.provide(DatabaseLive)));
