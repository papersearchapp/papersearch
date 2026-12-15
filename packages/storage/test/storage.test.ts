import { expect, spyOn, test } from "bun:test";
import { randomBytes } from "node:crypto";
import { S3Client } from "@aws-sdk/client-s3";
import { ConfigProvider, Effect } from "effect";
import { cipher, Storage, StorageRequestFailed } from "../src/index";

test("objects are randomized and authenticated against tenant, path and contents", () => {
  Effect.runSync(
    Effect.gen(function* () {
      const box = yield* cipher(randomBytes(32));
      const msg = Buffer.from("paper");
      const bytes = yield* box.seal("a/1", msg);

      expect(bytes).not.toEqual(yield* box.seal("a/1", msg));
      expect(yield* box.open("a/1", bytes)).toEqual(msg);
      expect((yield* Effect.exit(box.open("b/1", bytes)))._tag).toBe("Failure");

      bytes[13] += 1;
      expect((yield* Effect.exit(box.open("a/1", bytes)))._tag).toBe("Failure");
    })
  );
});

test("failed object requests hide driver details and forward the abort signal", async () => {
  const send = spyOn(S3Client.prototype, "send").mockImplementation(() =>
    Promise.reject(new Error("private object path"))
  );
  const config = ConfigProvider.fromEnvRecord({
    S3_ENDPOINT: "http://127.0.0.1:9000",
    S3_ACCESS_KEY: "test",
    S3_SECRET_KEY: "x".repeat(16),
    FILE_KEY: "a".repeat(64),
  });
  try {
    const error = await Effect.runPromise(
      Effect.gen(function* () {
        const store = yield* Storage.make;
        return yield* Effect.flip(store.get("sample"));
      }).pipe(
        Effect.scoped,
        Effect.provideService(ConfigProvider.ConfigProvider, config)
      )
    );
    expect(error).toBeInstanceOf(StorageRequestFailed);
    expect(JSON.stringify(error)).not.toContain("private object path");
    expect(send.mock.calls[0][1]).toMatchObject({
      abortSignal: expect.any(AbortSignal),
    });
  } finally {
    send.mockRestore();
  }
});
