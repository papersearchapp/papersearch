import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { Effect } from "effect";

const initialize = Effect.gen(function* () {
  const template = yield* Effect.tryPromise(() =>
    Bun.file(".env.example").text()
  );
  const contents = template.replaceAll(
    "=generate",
    () => `=${randomBytes(32).toString("hex")}`
  );

  yield* Effect.tryPromise(() =>
    writeFile(".env", contents, { flag: "wx", mode: 0o600 })
  );
});

await Effect.runPromise(initialize);
