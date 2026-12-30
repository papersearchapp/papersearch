import { and, Database, databaseQuery, document, eq } from "@pilot/db";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { DocumentNotFoundError } from "../../error";
import { rateLimitMiddleware, spaceMiddleware } from "../middleware";
import type { ApiResult } from "../result";
import { runtime } from "../runtime.server";
import { documentChanges } from "./fields";

export const editDocument = createServerFn({ method: "POST" })
  .middleware([spaceMiddleware, rateLimitMiddleware("editDocument")])
  .validator(
    z.object({
      id: z.uuid(),
      changes: documentChanges,
    })
  )
  .handler(
    ({
      data,
      context,
    }): Promise<ApiResult<{ id: string; title: string; createdAt: Date }>> =>
      runtime.runPromise(
        Effect.gen(function* () {
          yield* context.rateLimit;

          const { db } = yield* Database;

          const [item] = yield* databaseQuery(() =>
            db
              .update(document)
              .set({ ...data.changes, updatedAt: new Date() })
              .where(
                and(
                  eq(document.id, data.id),
                  eq(document.spaceId, context.space.id)
                )
              )
              .returning({
                id: document.id,
                title: document.title,
                createdAt: document.createdAt,
              })
          );

          if (!item) {
            return yield* new DocumentNotFoundError();
          }

          return item;
        }).pipe(
          Effect.match({
            onSuccess: (value) => ({ ok: true, value }) as const,
            onFailure: (error) => {
              switch (error._tag) {
                case "AuthenticationRateLimited":
                  return { ok: false, reason: "tooManyAttempts" } as const;
                case "DocumentNotFoundError":
                  return { ok: false, reason: "failure" } as const;
                default:
                  return { ok: false, reason: "serviceUnavailable" } as const;
              }
            },
          })
        ),
        { signal: getRequest().signal }
      )
  );
