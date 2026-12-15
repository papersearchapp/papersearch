import { createHash } from "node:crypto";
import { Effect } from "effect";

export const identify = Effect.fn("AI.identify")((data: Buffer) =>
  Effect.sync(() => {
    if (!data.length) {
      return null;
    }
    const magic = data.subarray(0, 12).toString("hex");
    if (magic.startsWith("255044462d")) {
      return "application/pdf";
    }
    if (magic.startsWith("ffd8ff")) {
      return "image/jpeg";
    }
    if (magic.startsWith("89504e470d0a1a0a")) {
      return "image/png";
    }
    if (magic.startsWith("49492a00") || magic.startsWith("4d4d002a")) {
      return "image/tiff";
    }
    if (magic.startsWith("52494646") && magic.endsWith("57454250")) {
      return "image/webp";
    }
    try {
      const text = new TextDecoder("utf8", { fatal: true }).decode(data);
      if (
        text.trim() &&
        !Array.from(text.slice(0, 8192)).some(
          (c) => c < " " && !"\r\n\t\f".includes(c)
        ) &&
        !data.includes(0)
      ) {
        return "text/plain";
      }
    } catch {
      return null;
    }
    return null;
  })
);

export const digest = Effect.fn("AI.digest")((data: Uint8Array | string) =>
  Effect.sync(() => createHash("sha256").update(data).digest("hex"))
);
