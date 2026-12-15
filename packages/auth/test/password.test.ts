import { expect, test } from "bun:test";
import { password } from "../src/index";

test("Argon2id verifies only the matching secret", async () => {
  const hash = await password.hash("temporary phrase");
  expect(hash.startsWith("$argon2id$")).toBe(true);
  expect(await password.verify({ hash, password: "temporary phrase" })).toBe(
    true
  );
  expect(await password.verify({ hash, password: "different" })).toBe(false);
});
