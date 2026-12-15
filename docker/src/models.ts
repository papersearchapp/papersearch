import { createHash } from "node:crypto";
import { mkdir, rename, unlink } from "node:fs/promises";
import { join } from "node:path";
import { Config, Effect, Stream } from "effect";
import {
  ChecksumMismatch,
  ModelDownloadFailed,
  ModelExists,
  ModelReadFailed,
  UnknownModel,
} from "./error";

const e5 =
  "Xenova/multilingual-e5-small/resolve/761b726dd34fb83930e26aab4e9ac3899aa1fa78/";
const llm = "qwen2.5-1.5b-instruct-q4_k_m.gguf";

const destination = Config.String("MODEL_DEST").pipe(
  Config.withDefault(join(import.meta.dir, "../../models"))
);

const install = Effect.fn("Models.install")(function* (
  source: string,
  name: string,
  expected: string
) {
  const base = yield* destination;
  const target = join(base, name);
  const path = `${target}.part`;

  if (yield* Effect.tryPromise(() => Bun.file(target).exists())) {
    return yield* Effect.fail(
      new ModelExists({ message: `Existing file: ${name}` })
    );
  }

  const response = yield* Effect.tryPromise((signal) =>
    fetch(`https://huggingface.co/${source}`, { signal })
  );
  if (!response.ok) {
    return yield* Effect.fail(
      new ModelDownloadFailed({ message: `Download failed ${response.status}` })
    );
  }

  yield* Effect.tryPromise(() => Bun.write(path, response));
  const hash = createHash("sha256");

  yield* Stream.fromReadableStream({
    evaluate: () => Bun.file(path).stream(),
    onError: (cause) =>
      new ModelReadFailed({ message: "Cannot read downloaded model", cause }),
  }).pipe(Stream.runForEach((bytes) => Effect.sync(() => hash.update(bytes))));

  if (hash.digest("hex") !== expected) {
    yield* Effect.tryPromise(() => unlink(path));
    return yield* Effect.fail(
      new ChecksumMismatch({ message: "Checksum mismatch" })
    );
  }

  yield* Effect.tryPromise(() => rename(path, target));
  yield* Effect.logInfo(`Verified ${name}`);
});

const main = Effect.gen(function* () {
  const base = yield* destination;
  yield* Effect.tryPromise(() => mkdir(join(base, "e5"), { recursive: true }));

  switch (process.argv[2]) {
    case "e5":
      yield* install(
        `${e5}onnx/model_quantized.onnx`,
        "e5/model.onnx",
        "f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193"
      );
      yield* install(
        `${e5}tokenizer.json`,
        "e5/tokenizer.json",
        "0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39"
      );
      break;
    case "qwen":
      yield* install(
        `Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/${llm}`,
        llm,
        "6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e"
      );
      break;
    default:
      return yield* Effect.fail(
        new UnknownModel({ message: "Choose e5 or qwen" })
      );
  }
});

await Effect.runPromise(main);
