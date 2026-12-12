import { createHash } from "node:crypto";
import { mkdir, rename, unlink } from "node:fs/promises";
import { join } from "node:path";

const base = process.env.MODEL_DEST ?? join(import.meta.dir, "../models");
await mkdir(join(base, "e5"), { recursive: true });
const e5 =
  "Xenova/multilingual-e5-small/resolve/761b726dd34fb83930e26aab4e9ac3899aa1fa78/";
const llm = "qwen2.5-1.5b-instruct-q4_k_m.gguf";
async function install(source: string, name: string, expected: string) {
  const target = join(base, name);
  const path = `${target}.part`;
  if (await Bun.file(target).exists()) {
    throw new Error(`Existing file: ${name}`);
  }
  const response = await fetch(`https://huggingface.co/${source}`);
  if (!response.ok) {
    throw new Error(`Download failed ${response.status}`);
  }
  await Bun.write(path, response);
  const hash = createHash("sha256");
  for await (const bytes of Bun.file(path).stream()) {
    hash.update(bytes);
  }
  if (hash.digest("hex") !== expected) {
    await unlink(path);
    throw new Error("Checksum mismatch");
  }
  await rename(path, target);
  console.info(`Verified ${name}`);
}
switch (process.argv[2]) {
  case "e5":
    await install(
      `${e5}onnx/model_quantized.onnx`,
      "e5/model.onnx",
      "f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193"
    );
    await install(
      `${e5}tokenizer.json`,
      "e5/tokenizer.json",
      "0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39"
    );
    break;
  case "qwen":
    await install(
      `Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/${llm}`,
      llm,
      "6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e"
    );
    break;
  default:
    throw new Error("Choose e5 or qwen");
}
