import { Database, databaseQuery } from "@papersearch/db";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import z from "zod";
import { InvalidWorkspaceError } from "@/error";
import type { ApiResult } from "@/lib/result";
import { authMiddleware, rateLimitMiddleware } from "../middleware";
import { runtime } from "../runtime.server";

export const listMembers = createServerFn({ method: "GET" })
  .validator(
    z.object({
      spaceId: z.uuid(),
    })
  )
  .middleware([authMiddleware, rateLimitMiddleware("listMembers")])
  .handler(
    ({ data, context }): Promise<ApiResult<{ email: string }[]>> =>
      runtime.runPromise(
        Effect.gen(function* () {
          yield* context.rateLimit;

          const { db } = yield* Database;

          const isMember = yield* databaseQuery(() =>
            db.query.members.findFirst({
              where: {
                space: data.spaceId,
                person: context.user.id,
              },
            })
          );

          if (!isMember) {
            return yield* new InvalidWorkspaceError();
          }

          const rows = yield* databaseQuery(() =>
            db.query.members.findMany({
              where: { space: data.spaceId },
              columns: {},
              with: {
                user: { columns: { email: true } },
              },
            })
          );

          return { ok: true, value: rows.map(({ user }) => user) } as const;
        }).pipe(
          Effect.catchTags({
            QueryFailed: () =>
              Effect.succeed({
                ok: false,
                reason: "serviceUnavailable",
              } as const),
            InvalidWorkspaceError: () =>
              Effect.succeed({ ok: false, reason: "failure" } as const),
            AuthenticationRateLimited: () =>
              Effect.succeed({ ok: false, reason: "tooManyAttempts" } as const),
            AuthenticationUnavailable: () =>
              Effect.succeed({
                ok: false,
                reason: "serviceUnavailable",
              } as const),
          })
        ),
        { signal: getRequest().signal }
      )
  );
