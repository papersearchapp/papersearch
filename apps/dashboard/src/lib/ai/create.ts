import { chat, Database, databaseQuery } from "@pilot/db";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { rateLimitMiddleware, spaceMiddleware } from "../middleware";
import type { ApiResult } from "../result";
import { runtime } from "../runtime.server";

export const createChat = createServerFn({ method: "POST" })
  .middleware([spaceMiddleware, rateLimitMiddleware("createChat")])
  .validator(
    z.object({
      spaceId: z.uuid(),
      title: z.string().trim().min(1).max(160).optional(),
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
          const id = crypto.randomUUID();

          const [item] = yield* databaseQuery(() =>
            db
              .insert(chat)
              .values({
                id,
                spaceId: context.space.id,
                userId: context.user.id,
                title: data.title ?? "",
              })
              .returning({
                id: chat.id,
                title: chat.title,
                createdAt: chat.createdAt,
              })
          );

          return item;
        }).pipe(
          Effect.match({
            onSuccess: (value) => ({ ok: true, value }) as const,
            onFailure: (error) =>
              ({
                ok: false,
                reason:
                  error._tag === "AuthenticationRateLimited"
                    ? "tooManyAttempts"
                    : "serviceUnavailable",
              }) as const,
          })
        ),
        { signal: getRequest().signal }
      )
  );
