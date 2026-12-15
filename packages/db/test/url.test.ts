import { expect, test } from "bun:test";
import { ConfigProvider, Effect, Redacted } from "effect";
import { databaseUrl } from "../src/url";

const parse = (value: string) =>
  databaseUrl.parse(ConfigProvider.fromEnvRecord({ DATABASE_URL: value }));

test("secrets stay redacted in configuration and validation errors", () => {
  const value = "postgres://test:sensitive@localhost:5432/example";
  const url = Effect.runSync(parse(value));
  expect(Redacted.value(url)).toBe(value);
  expect(JSON.stringify(url)).not.toContain("sensitive");

  for (const invalid of ["https://sensitive", "postgres://[sensitive"]) {
    const error = Effect.runSyncExit(parse(invalid));
    expect(error._tag).toBe("Failure");
    expect(String(error)).not.toContain("sensitive");
  }
});
