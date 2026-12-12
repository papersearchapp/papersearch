import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import type { Structured } from "./analyze";
import { parsed } from "./analyze";
import type { Chunk } from "./providers";
import { chunk } from "./providers";

async function execute(script: string, dir: string, signal: AbortSignal) {
  signal.throwIfAborted();
  await new Promise<void>((resolve, reject) => {
    const child = spawn("python3", [join(import.meta.dir, script)], {
      cwd: dir,
      env: {
        PATH: process.env.PATH,
        TMPDIR: dir,
        LANG: "C.UTF-8",
        OMP_THREAD_LIMIT: "2",
        TOKENIZERS_PARALLELISM: "false",
      },
      stdio: "ignore",
      detached: true,
    });
    function cancel() {
      if (child.pid) {
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch {
          /* Process already exited. */
        }
      }
    }
    signal.addEventListener("abort", cancel, { once: true });
    child.once("error", reject);
    child.once("close", (code) => {
      signal.removeEventListener("abort", cancel);
      if (code === 0) {
        resolve();
      } else {
        reject(new Error("Native stage failed"));
      }
    });
  });
}
export async function scratch<A>(operation: (dir: string) => Promise<A>) {
  const dir = await mkdtemp(join(tmpdir(), "ps-"));
  try {
    return await operation(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
export function parseFile(
  data: Buffer,
  mime: string,
  config: object,
  signal: AbortSignal
) {
  return scratch(async (dir) => {
    await Bun.write(`${dir}/source`, data);
    await Bun.write(`${dir}/settings`, JSON.stringify({ ...config, mime }));
    try {
      await execute("extract.py", dir, signal);
    } catch (error) {
      if (await Bun.file(`${dir}/failure`).exists()) {
        throw new Error(await Bun.file(`${dir}/failure`).text());
      }
      throw error;
    }
    const pages = (await Bun.file(`${dir}/pages`).text())
      .trim()
      .split("\n")
      .map((line) => parsed.parse(JSON.parse(line)));
    const thumbnail = Buffer.from(
      await Bun.file(`${dir}/thumb.jpg`).arrayBuffer()
    );
    return { pages, thumbnail };
  });
}
export function embed(
  pages: Pick<Structured, "blocks" | "number">[],
  cached: Chunk[],
  config: object,
  signal: AbortSignal
) {
  return scratch(async (dir) => {
    const cache = Object.fromEntries(
      cached
        .filter((c) => c.vector)
        .map((c) => [`${c.version}:${c.contentHash}`, c.vector])
    );
    await Bun.write(`${dir}/settings`, JSON.stringify(config));
    await Bun.write(`${dir}/cache`, JSON.stringify(cache));
    await Bun.write(
      `${dir}/blocks`,
      JSON.stringify(pages.map(({ blocks, number }) => ({ blocks, number })))
    );
    await execute("embed.py", dir, signal);
    return {
      chunks: z.array(chunk).parse(await Bun.file(`${dir}/chunks`).json()),
      degraded: await Bun.file(`${dir}/degraded`).exists(),
    };
  });
}
