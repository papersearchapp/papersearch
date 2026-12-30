import { Database, databaseQuery } from "@pilot/db";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { rateLimitMiddleware, spaceMiddleware } from "../middleware";
import type { ApiResult } from "../result";
import { runtime } from "../runtime.server";

export const pageSize = 64;

export const listDocuments = createServerFn({ method: "GET" })
  .middleware([spaceMiddleware, rateLimitMiddleware("listDocuments")])
  .validator(
    z.object({
      offset: z.int().min(0).default(0),
      search: z.string().trim().max(512).default(""),
    })
  )
  .handler(
    ({
      data,
      context,
    }): Promise<
      ApiResult<{
        items: { id: string; title: string; createdAt: Date }[];
        next: number | undefined;
      }>
    > =>
      runtime.runPromise(
        Effect.gen(function* () {
          yield* context.rateLimit;

          const { db } = yield* Database;

          const search = data.search.replace(/[\\%_]/gu, "\\$&");

          const items = yield* databaseQuery(() =>
            db.query.document.findMany({
              columns: { id: true, title: true, createdAt: true },
              where: {
                spaceId: context.space.id,
                ...(search ? { title: { ilike: `%${search}%` } } : {}),
              },
              offset: data.offset,
              limit: pageSize + 1,
              orderBy: { createdAt: "desc", id: "asc" },
            })
          );

          return {
            items: items.slice(0, pageSize),
            next: items.length > pageSize ? data.offset + pageSize : undefined,
          };
        }).pipe(
          Effect.match({
            onSuccess: (value) => ({ ok: true, value }) as const,
            onFailure: (error) => {
              switch (error._tag) {
                case "AuthenticationRateLimited":
                  return { ok: false, reason: "tooManyAttempts" } as const;
                default:
                  return { ok: false, reason: "serviceUnavailable" } as const;
              }
            },
          })
        ),
        { signal: getRequest().signal }
      )
  );
