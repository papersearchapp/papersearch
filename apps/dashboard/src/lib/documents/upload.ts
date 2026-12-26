import { digest, identify } from "@papersearch/ai";
import { and, Database, databaseQuery, documents, eq } from "@papersearch/db";
import { enqueue } from "@papersearch/queue";
import { pathFor, Storage } from "@papersearch/storage";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Config, Effect, Schema } from "effect";
import z from "zod";
import { ApiFailure, AuthenticationRateLimited } from "@/error";
import { authMiddleware, rateLimitMiddleware } from "../middleware";
import { runtime } from "../runtime.server";

const maxBytes = Config.schema(
  Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 100_000_000 })),
  "MAX_BYTES"
).pipe(Config.withDefault(25_000_000));

export const uploadDocument = createServerFn({ method: "POST" })
  .validator(
    z
      .instanceof(FormData)
      .transform((form) => ({
        spaceId: form.get("spaceId"),
        file: form.get("file"),
      }))
      .pipe(z.object({ spaceId: z.uuid(), file: z.file() }))
  )
  .middleware([authMiddleware, rateLimitMiddleware("uploadDocument")])
  .handler(({ data, context }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        yield* context.rateLimit;

        const space = data.spaceId;
        const { db } = yield* Database;

        const member = yield* databaseQuery(() =>
          db.query.members.findFirst({
            where: { space, person: context.user.id },
            columns: { space: true },
          })
        );

        if (!member) {
          return yield* new ApiFailure({ reason: "failure" });
        }

        const limit = yield* maxBytes;
        const file = data.file;

        if (file.size > limit) {
          return yield* new ApiFailure({ reason: "size" });
        }

        const store = yield* Storage;
        const body = Buffer.from(
          yield* Effect.tryPromise(() => file.arrayBuffer())
        );

        const mime = yield* identify(body);

        if (!mime) {
          return yield* new ApiFailure({ reason: "format" });
        }

        const hash = yield* digest(body);

        const [row] = yield* databaseQuery(() =>
          db
            .insert(documents)
            .values({
              space,
              name: file.name.slice(0, 200).replaceAll("\0", ""),
              mime,
              hash,
            })
            .onConflictDoNothing()
            .returning()
        );

        if (!row) {
          return yield* new ApiFailure({ reason: "duplicate" });
        }

        yield* store.put(pathFor(row), body);

        const [queued] = yield* databaseQuery(() =>
          db
            .update(documents)
            .set({ status: "queued" })
            .where(
              and(
                eq(documents.id, row.id),
                eq(documents.space, space),
                eq(documents.status, "uploading"),
                eq(documents.revision, row.revision)
              )
            )
            .returning()
        );

        if (!queued) {
          return yield* new ApiFailure({ reason: "serviceUnavailable" });
        }

        // The worker reconciles queued revisions from PostgreSQL if Redis is down.
        yield* enqueue(queued).pipe(
          Effect.catch(() => Effect.logWarning("Enqueue deferred"))
        );

        return { id: row.id };
      }).pipe(
        Effect.match({
          onSuccess: (value) => ({ ok: true, value }) as const,
          onFailure: (error) => {
            if (error instanceof ApiFailure) {
              return { ok: false, reason: error.reason } as const;
            }

            if (error instanceof AuthenticationRateLimited) {
              return { ok: false, reason: "tooManyAttempts" } as const;
            }

            return { ok: false, reason: "serviceUnavailable" } as const;
          },
        })
      ),
      { signal: getRequest().signal }
    )
  );
