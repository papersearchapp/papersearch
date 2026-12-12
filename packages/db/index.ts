import { connection } from "@papersearch/config";
import { drizzle } from "drizzle-orm/postgres-js";
import { Context, Effect, Layer } from "effect";
import postgres from "postgres";
import * as schema from "./schema";

export { and, desc, eq, gt, inArray, lt, or, sql } from "drizzle-orm";
export * from "./schema";

const open = () => {
  const client = postgres(connection.parse(process.env).DATABASE_URL, {
    max: 6,
    onnotice: () => undefined,
  });
  return {
    db: drizzle(client, { schema }),
    close: () => client.end({ timeout: 5 }),
  };
};
export class Database extends Context.Service<
  Database,
  ReturnType<typeof open>
>()("Database") {}
export const database = Layer.effect(
  Database,
  Effect.acquireRelease(Effect.sync(open), (service) =>
    Effect.promise(service.close)
  )
);
