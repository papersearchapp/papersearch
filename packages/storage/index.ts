import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { connection } from "@papersearch/config";
import { Context, Effect, Layer } from "effect";

export function cipher(key: Buffer) {
  return {
    seal(path: string, bytes: Uint8Array) {
      const nonce = randomBytes(12);
      const enc = createCipheriv("aes-256-gcm", key, nonce);
      enc.setAAD(Buffer.from(path));
      return Buffer.concat([
        nonce,
        enc.update(bytes),
        enc.final(),
        enc.getAuthTag(),
      ]);
    },
    open(path: string, bytes: Uint8Array) {
      const dec = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
      dec.setAAD(Buffer.from(path));
      dec.setAuthTag(bytes.subarray(-16));
      return Buffer.concat([dec.update(bytes.subarray(12, -16)), dec.final()]);
    },
  };
}
export type Area = "original" | "thumbnail" | "processed";
export function pathFor(
  d: { id: string; space: string },
  area: Area = "original"
) {
  return [d.space, area, d.id].join("/");
}
function connect() {
  const env = connection.parse(process.env);
  const box = cipher(Buffer.from(env.FILE_KEY, "hex"));
  const s3 = new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: "us-east-1",
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY,
      secretAccessKey: env.S3_SECRET_KEY,
    },
    forcePathStyle: true,
    requestHandler: { requestTimeout: 30_000, throwOnRequestTimeout: true },
  });
  const params = (Key: string) => ({ Bucket: env.S3_BUCKET, Key });
  return {
    put: (key: string, data: Uint8Array) =>
      Effect.tryPromise((signal) =>
        s3.send(
          new PutObjectCommand({ ...params(key), Body: box.seal(key, data) }),
          { abortSignal: signal }
        )
      ),
    get: (key: string) =>
      Effect.tryPromise(async (signal) => {
        const object = await s3.send(new GetObjectCommand(params(key)), {
          abortSignal: signal,
        });
        if (!object.Body) {
          throw new Error("Missing body");
        }
        return box.open(key, await object.Body.transformToByteArray());
      }),
    remove: (key: string) =>
      Effect.tryPromise((signal) =>
        s3.send(new DeleteObjectCommand(params(key)), { abortSignal: signal })
      ),
    close: () => s3.destroy(),
  };
}
export class Storage extends Context.Service<
  Storage,
  ReturnType<typeof connect>
>()("Storage") {}
export const storage = Layer.effect(
  Storage,
  Effect.acquireRelease(Effect.sync(connect), (v) => Effect.sync(v.close))
);
