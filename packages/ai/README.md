# Local document processing

The AI package imports no application database or HTTP handlers. Bun handles orchestration, typed inputs, normalization, deterministic extraction, classification, similarity and source checks. Python runs Poppler, Pillow, Tesseract and optional ONNX Runtime. No model is downloaded while handling a job.

## Model setup

From the repository root, install each desired model once. The installer uses a fixed Hugging Face repository revision, checks SHA-256 before renaming files and refuses to overwrite installed files. Air-gapped hosts can copy the verified models directory in advance. Keep redistribution terms and notices with any weights you distribute.

```sh
bun docker/src/models.ts e5
bun docker/src/models.ts qwen
```

Set SEMANTIC=1 to build the worker with ONNX and tokenizers, MODEL_REVISION=761b726 for the supplied E5 model, and LOCAL_LLM=1 to enable Qwen. Use `bun run infra:ai` in development or `docker compose --profile llm up -d --build` for hosting. For E5 alone omit Qwen, leave LOCAL_LLM=0 and use the standard Compose command. The sample environment starts with OCR, extraction, keyword classification, chunking and full-text search alone. Set a new MODEL_REVISION whenever changing weights, tokenizer or pooling. Reprocess embeddings after switching.

- [Multilingual E5 Small](https://huggingface.co/intfloat/multilingual-e5-small) is MIT licensed. The installer uses the [quantized ONNX conversion](https://huggingface.co/Xenova/multilingual-e5-small/tree/761b726dd34fb83930e26aab4e9ac3899aa1fa78), with the same tokenizer digest as the upstream repository. The conversion has no distinct license field in its repository metadata. This adapter expects 384 outputs, mean pooling and normalized passage and query vectors.
- [Qwen2.5 1.5B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF) uses Apache-2.0. The sample uses Q4_K_M. LLM_FILE can select another compatible GGUF in the mounted directory. The private [llama.cpp server](https://github.com/ggml-org/llama.cpp/tree/master/tools/server) runs one slot with a 4096-token context, at most 480 generated tokens and idle unloading after 90 seconds. It receives limited excerpts. No tools are registered.
- ONNX Runtime and llama.cpp use MIT, Tesseract uses Apache-2.0 and Poppler uses GPL terms. Review distribution obligations for bundled binaries and all transitive libraries before redistributing container images. This is a dependency inventory, not legal clearance.

## Programmatic use

Run this example from a TypeScript file in `apps/worker/src/` with the worker environment. The extraction adapter requires the Python scripts beside the TypeScript sources. All file handling uses a private temporary directory and a restricted child environment. The worker preserves the original and commits raw and normalized pages before attempting inference.

```ts
import {
  analyze,
  embedTexts,
  identify,
  infer,
  llama,
  parseFile,
} from "@papersearch/ai";
import { Effect } from "effect";
import { Settings } from "./settings";

const example = Effect.gen(function* () {
  const { config } = yield* Settings.make;
  const bytes = yield* Effect.tryPromise(() =>
    Bun.file("sample.pdf").arrayBuffer()
  );
  const data = Buffer.from(bytes);
  const mime = yield* identify(data);

  if (!mime) {
    return yield* Effect.fail(new Error("Unsupported input"));
  }

  const parsed = yield* parseFile(data, mime, config);
  const { pages, info } = yield* analyze(parsed.pages);
  const query = yield* embedTexts(["monthly rent"], config, true);
  const result = config.LOCAL_LLM === "1" ? yield* infer(llama, pages) : null;

  return { info, query, result };
});

await Effect.runPromise(example.pipe(Effect.timeout("10 minutes")));
```

Pass trusted JSON Schema to infer. Ajv supports strings, numbers, integers, booleans, date formats, enums, nullable values, arrays and nested objects. The provider may support a narrower grammar. Unverifiable values become null. Remaining schema violations trigger one retry and then a null result. Evidence checks validate literal presence, not semantic correctness. Exact numeric and date normalization across formats can fail closed. Tags and summaries are intentionally extractive. No financial or deadline decisions should be automated from these results.

Replace LLMProvider.generate for another provider. No remote endpoint is configurable today. Before enabling a remote provider require an explicit operator opt-in, workspace disclosure, consent and data minimization. Keep validation after inference and prevent model-initiated network or tool access.

## Raspberry Pi

Use 64-bit Linux, Docker Engine with Compose v2 and an SSD for models and volumes. Build images on a larger ARM64 host if RAM is limited. Copy the project, verified models and saved container images to the Pi. Load images with docker load and run the hosting steps with --no-build. Defaults are targets, not measured Pi limits.

| Host   | Configuration                                                                                                                                          |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 4 GB   | PROFILE=lite caps pages at 40 and pixels at 10 million. Use concurrency one, a 1 GB worker and disable the LLM initially.                              |
| 8 GB   | PROFILE=standard, one job, two CPUs, 2 GB worker, optional 3 GB inference container.                                                                   |
| 16 GB+ | PROFILE=performance allows CONCURRENCY up to 8. Raise CPU, memory and tmpfs allowances proportionally. Larger GGUF models require a higher LLM_MEMORY. |

The default upload limit is 25 MB. PDF pages are handled individually up to 80 pages. Rendering is capped at 3508 pixels on the long side. Image input defaults to 20 million pixels. Extraction also limits text volume, native command time, scratch file size and total job time. Adjust MAX_BYTES, MAX_PAGES, MAX_PIXELS, TEMP_MB, TIMEOUT_SECONDS, OCR_LANG, WORKER_MEMORY and WORKER_CPUS together. Additional OCR languages require corresponding Tesseract data installed at image build time. The 300 MB tmpfs is shared across concurrent jobs.

## Testing

Run these commands from the root with the production worker running. For development, substitute the same Compose files and profiles used by bun run infra:ai. Set TEST_E5 and TEST_QWEN only for installed models.

```sh
docker compose exec worker sh -c 'python3 packages/ai/test/fixtures.py && NATIVE=1 TEST_E5=1 TEST_QWEN=1 bun test packages/ai'
docker compose exec worker bun packages/ai/src/benchmark.ts packages/ai/bench/manifest.json
```

The benchmark takes a JSON array with local file path, expected class, terms, exact fields and optional query. It reports timings, Bun CPU and peak RSS, term and field recall, keyword accuracy and retrieval rank. The sample uses three synthetic German texts. Supply labeled scans to evaluate OCR. Measure the entire container separately for native child CPU and RAM. The harness does not yet measure character error rate or tokens per second.
