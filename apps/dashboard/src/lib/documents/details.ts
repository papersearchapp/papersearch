import { detail } from "@papersearch/contracts";
import { Database, databaseQuery } from "@papersearch/db";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect, Schema } from "effect";
import z from "zod";
import { ApiFailure, AuthenticationRateLimited } from "@/error";
import { authMiddleware, rateLimitMiddleware } from "../middleware";
import { runtime } from "../runtime.server";

export const documentDetails = createServerFn({ method: "GET" })
  .validator(z.strictObject({ spaceId: z.uuid(), id: z.uuid() }))
  .middleware([authMiddleware, rateLimitMiddleware("documentDetails")])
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

        const row = yield* databaseQuery(() =>
          db.query.documents.findFirst({
            where: { space, id: data.id },
            columns: { status: true },
            with: {
              pages: {
                columns: { number: true, normalized: true },
                orderBy: { number: "asc" },
              },
              metadata: { columns: { result: true } },
            },
          })
        );

        if (!row || row.status === "deleting") {
          return yield* new ApiFailure({ reason: "failure" });
        }

        return yield* Schema.decodeUnknownEffect(detail)({
          pages: row.pages,
          result: row.metadata?.result ?? null,
        });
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
