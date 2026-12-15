import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Config, Effect, Schema } from "effect";
import type { Structured } from "./analyze";
import { parsed } from "./analyze";
import { ExtractionFailed, NativeStageFailed } from "./error";
import type { Chunk } from "./providers";
import { chunk } from "./providers";

const execute = Effect.fn("Native.execute")(function* (
  script: string,
  dir: string
) {
  const path = yield* Config.String("PATH");

  yield* Effect.callback<void, NativeStageFailed>((resume) => {
    const child = spawn("python3", [join(import.meta.dir, script)], {
      cwd: dir,
      env: {
        PATH: path,
        TMPDIR: dir,
        LANG: "C.UTF-8",
        OMP_THREAD_LIMIT: "2",
        TOKENIZERS_PARALLELISM: "false",
      },
      stdio: "ignore",
      detached: true,
    });

    child.once("error", () =>
      resume(
        Effect.fail(
          new NativeStageFailed({ message: "Native stage could not start" })
        )
      )
    );
    child.once("close", (code) => {
      resume(
        code === 0
          ? Effect.void
          : Effect.fail(
              new NativeStageFailed({ message: "Native stage failed" })
            )
      );
    });

    return Effect.sync(() => {
      if (child.pid && child.exitCode === null) {
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch {
          // The process group may have already exited.
        }
      }
    });
  });
});

const scratch = Effect.acquireRelease(
  Effect.tryPromise(() => mkdtemp(join(tmpdir(), "ps-"))),
  (dir) => Effect.promise(() => rm(dir, { recursive: true, force: true }))
);

const extract = Effect.fn("Native.extract")(function* (dir: string) {
  yield* execute("extract.py", dir).pipe(
    Effect.catch((error) =>
      Effect.gen(function* () {
        const file = Bun.file(`${dir}/failure`);
        if (yield* Effect.tryPromise(() => file.exists())) {
          const reason = yield* Effect.tryPromise(() => file.text());
          const code = yield* Schema.decodeUnknownEffect(
            Schema.Literals([
              "invalid",
              "limits",
              "encrypted",
              "locked_or_corrupt",
            ])
          )(reason);
          return yield* Effect.fail(new ExtractionFailed({ reason: code }));
        }

        return yield* Effect.fail(error);
      })
    )
  );
});

const decodePage = Schema.decodeUnknownEffect(Schema.fromJsonString(parsed));

export const parseFile = Effect.fn("Native.parseFile")(function* (
  data: Buffer,
  mime: string,
  config: object
) {
  const dir = yield* scratch;

  yield* Effect.tryPromise(() => Bun.write(`${dir}/source`, data));
  yield* Effect.tryPromise(() =>
    Bun.write(`${dir}/settings`, JSON.stringify({ ...config, mime }))
  );

  yield* extract(dir);

  const text = yield* Effect.tryPromise(() => Bun.file(`${dir}/pages`).text());
  const pages = yield* Effect.forEach(text.trim().split("\n"), (line) =>
    decodePage(line)
  );

  const thumbnail = yield* Effect.tryPromise(() =>
    Bun.file(`${dir}/thumb.jpg`).arrayBuffer()
  );

  return { pages, thumbnail: Buffer.from(thumbnail) };
}, Effect.scoped);

export const embed = Effect.fn("Native.embed")(function* (
  pages: Pick<Structured, "blocks" | "number">[],
  cached: readonly Chunk[],
  config: object
) {
  const dir = yield* scratch;
  const cache = Object.fromEntries(
    cached
      .filter((c) => c.vector)
      .map((c) => [`${c.version}:${c.contentHash}`, c.vector])
  );

  const content = pages.map(({ blocks, number }) => ({ blocks, number }));

  yield* Effect.tryPromise(() =>
    Bun.write(`${dir}/settings`, JSON.stringify(config))
  );

  yield* Effect.tryPromise(() =>
    Bun.write(`${dir}/cache`, JSON.stringify(cache))
  );

  yield* Effect.tryPromise(() =>
    Bun.write(`${dir}/blocks`, JSON.stringify(content))
  );

  yield* execute("embed.py", dir);

  const data = yield* Effect.tryPromise(() => Bun.file(`${dir}/chunks`).json());
  const chunks = yield* Schema.decodeUnknownEffect(Schema.Array(chunk))(data);
  const degraded = yield* Effect.tryPromise(() =>
    Bun.file(`${dir}/degraded`).exists()
  );

  return { chunks, degraded };
}, Effect.scoped);
