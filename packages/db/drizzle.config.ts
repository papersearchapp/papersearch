import { defineConfig } from "drizzle-kit";
import { Effect, Redacted } from "effect";
import { databaseUrl } from "./src/url";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./migrations",
  dbCredentials: {
    url: Redacted.value(
      Effect.runSync(
        Effect.gen(function* () {
          return yield* databaseUrl;
        })
      )
    ),
  },
});
