import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { Config, Context, Effect, Layer, Redacted, Schema } from "effect";
import { MissingObjectBody, StorageRequestFailed } from "./error";

export { MissingObjectBody, StorageRequestFailed } from "./error";

const storageRequest = <A>(execute: (signal: AbortSignal) => Promise<A>) =>
  Effect.tryPromise({
    try: execute,
    catch: () => new StorageRequestFailed(),
  }).pipe(Effect.tapError(() => Effect.logError("Storage request failed")));

export const cipher = Effect.fn("Storage.cipher")((key: Buffer) =>
  Effect.sync(() => ({
    seal: Effect.fn("Storage.seal")((path: string, bytes: Uint8Array) =>
      Effect.try(() => {
        const nonce = randomBytes(12);
        const enc = createCipheriv("aes-256-gcm", key, nonce);
        enc.setAAD(Buffer.from(path));
        return Buffer.concat([
          nonce,
          enc.update(bytes),
          enc.final(),
          enc.getAuthTag(),
        ]);
      })
    ),

    open: Effect.fn("Storage.open")((path: string, bytes: Uint8Array) =>
      Effect.try(() => {
        const dec = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
        dec.setAAD(Buffer.from(path));
        dec.setAuthTag(bytes.subarray(-16));
        return Buffer.concat([
          dec.update(bytes.subarray(12, -16)),
          dec.final(),
        ]);
      })
    ),
  }))
);

export type Area = "original" | "thumbnail" | "processed";

export function pathFor(
  d: { id: string; space: string },
  area: Area = "original"
) {
  return [d.space, area, d.id].join("/");
}

export class Storage extends Context.Service<Storage>()("papersearch/Storage", {
  make: Effect.gen(function* () {
    const endpoint = yield* Config.URL("S3_ENDPOINT");
    const accessKey = yield* Config.schema(
      Schema.Redacted(Schema.String.check(Schema.isMinLength(3))),
      "S3_ACCESS_KEY"
    );
    const secretKey = yield* Config.schema(
      Schema.Redacted(Schema.String.check(Schema.isMinLength(16))),
      "S3_SECRET_KEY"
    );
    const bucket = yield* Config.schema(
      Schema.String.check(Schema.isMinLength(3)),
      "S3_BUCKET"
    ).pipe(Config.withDefault("papersearch"));
    const fileKey = yield* Config.schema(
      Schema.Redacted(Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/u))),
      "FILE_KEY"
    );

    const box = yield* cipher(Buffer.from(Redacted.value(fileKey), "hex"));

    const s3 = yield* Effect.acquireRelease(
      Effect.sync(
        () =>
          new S3Client({
            endpoint: endpoint.href,
            region: "us-east-1",
            credentials: {
              accessKeyId: Redacted.value(accessKey),
              secretAccessKey: Redacted.value(secretKey),
            },
            forcePathStyle: true,
            requestHandler: {
              requestTimeout: 30_000,
              throwOnRequestTimeout: true,
            },
          })
      ),
      (client) => Effect.sync(() => client.destroy())
    );

    const params = (Key: string) => ({ Bucket: bucket, Key });

    const put = Effect.fn("Storage.put")(function* (
      key: string,
      data: Uint8Array
    ) {
      const Body = yield* box.seal(key, data);
      yield* storageRequest((signal) =>
        s3.send(new PutObjectCommand({ ...params(key), Body }), {
          abortSignal: signal,
        })
      );
    });

    const get = Effect.fn("Storage.get")(function* (key: string) {
      const { Body } = yield* storageRequest((signal) =>
        s3.send(new GetObjectCommand(params(key)), { abortSignal: signal })
      );

      if (!Body) {
        return yield* Effect.fail(
          new MissingObjectBody({ message: "Missing body" })
        );
      }

      const bytes = yield* storageRequest(() => Body.transformToByteArray());
      return yield* box.open(key, bytes);
    });

    const remove = Effect.fn("Storage.remove")(function* (key: string) {
      yield* storageRequest((signal) =>
        s3.send(new DeleteObjectCommand(params(key)), { abortSignal: signal })
      );
    });

    return { put, get, remove };
  }),
}) {
  static readonly layer = Layer.effect(this, this.make);
}
export const StorageLive = Storage.layer;
