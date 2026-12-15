import { expect, test } from "bun:test";
import { ConfigProvider, Effect } from "effect";
import { maxBytes } from "../src/documents";

const limit = (values: Record<string, string>) =>
  maxBytes.parse(ConfigProvider.fromEnvRecord(values));

test("upload limit defaults to 25 MB and accepts at most 100 MB", () => {
  expect(Effect.runSync(limit({}))).toBe(25_000_000);
  expect(Effect.runSync(limit({ MAX_BYTES: "100000000" }))).toBe(100_000_000);
  for (const value of ["0", "100000001", "1.5", "bad"]) {
    expect(Effect.runSyncExit(limit({ MAX_BYTES: value }))._tag).toBe(
      "Failure"
    );
  }
});
