import { modes } from "@papersearch/contracts/shared";
import {
  and,
  Database,
  databaseQuery,
  documents,
  eq,
  inArray,
  sql,
} from "@papersearch/db";
import { enqueue } from "@papersearch/queue";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import z from "zod";
import { ApiFailure, AuthenticationRateLimited } from "@/error";
import { authMiddleware, rateLimitMiddleware } from "../middleware";
import { runtime } from "../runtime.server";

export const retryDocument = createServerFn({ method: "POST" })
  .validator(
    z.strictObject({ spaceId: z.uuid(), id: z.uuid(), mode: z.enum(modes) })
  )
  .middleware([authMiddleware, rateLimitMiddleware("retryDocument")])
  .handler(({ data, context }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        yield* context.rateLimit;

        const { spaceId: space, id } = data;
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

        const row = yield* databaseQuery(() =>
          db.query.documents.findFirst({
            where: { space, id },
            columns: { revision: true, status: true },
          })
        );

        if (!row || row.status === "deleting") {
          return yield* new ApiFailure({ reason: "failure" });
        }

        const condition = and(
          eq(documents.space, space),
          eq(documents.id, id),
          inArray(documents.status, ["failed", "partial", "ready"]),
          eq(documents.revision, row.revision)
        );

        const [updated] = yield* databaseQuery(() =>
          db
            .update(documents)
            .set({
              revision: sql`${documents.revision}+1`,
              status: "queued",
              stage: null,
              reason: null,
              mode: data.mode,
              touched: new Date(),
            })
            .where(condition)
            .returning()
        );

        if (!updated) {
          return yield* new ApiFailure({ reason: "documentBusy" });
        }

        // The worker reconciles queued revisions if Redis is unavailable.
        yield* enqueue(updated).pipe(
          Effect.catch(() => Effect.logWarning("Enqueue deferred"))
        );

        return { id: data.id };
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
