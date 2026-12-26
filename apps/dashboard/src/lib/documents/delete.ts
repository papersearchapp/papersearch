import {
  and,
  Database,
  databaseQuery,
  documents,
  eq,
  inArray,
} from "@papersearch/db";
import { purge } from "@papersearch/queue";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import z from "zod";
import { ApiFailure, AuthenticationRateLimited } from "@/error";
import { authMiddleware, rateLimitMiddleware } from "../middleware";
import { runtime } from "../runtime.server";

export const deleteDocument = createServerFn({ method: "POST" })
  .validator(z.strictObject({ spaceId: z.uuid(), id: z.uuid() }))
  .middleware([authMiddleware, rateLimitMiddleware("deleteDocument")])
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

        const [marked] = yield* databaseQuery(() =>
          db
            .update(documents)
            .set({ status: "deleting", touched: new Date() })
            .where(condition)
            .returning()
        );

        if (!marked) {
          return yield* new ApiFailure({ reason: "documentBusy" });
        }

        // The worker resumes marked deletions if storage is unavailable.
        yield* purge(marked).pipe(
          Effect.catch(() => Effect.logWarning("Purge deferred"))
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
