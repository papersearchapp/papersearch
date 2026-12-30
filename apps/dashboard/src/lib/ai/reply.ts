import type { ChatMessage } from "@pilot/ai";
import { Chat, OpenRouterChatLive } from "@pilot/ai";
import { chatTurn, Database, databaseQuery } from "@pilot/db";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { ChatNotFoundError } from "../../error";
import { rateLimitMiddleware, spaceMiddleware } from "../middleware";
import type { ApiResult } from "../result";
import { runtime } from "../runtime.server";

export const reply = createServerFn({ method: "POST" })
  .middleware([spaceMiddleware, rateLimitMiddleware("reply")])
  .validator(
    z.object({
      spaceId: z.uuid(),
      chatId: z.uuid(),
      message: z.string().trim().min(1).max(8000),
    })
  )
  .handler(
    ({
      data,
      context,
    }): Promise<ApiResult<{ reply: string; position: number }>> =>
      runtime.runPromise(
        Effect.gen(function* () {
          yield* context.rateLimit;

          const { db } = yield* Database;

          const chat = yield* databaseQuery(() =>
            db.query.chat.findFirst({
              columns: { id: true },
              where: {
                id: data.chatId,
                userId: context.user.id,
                spaceId: context.space.id,
              },
              with: {
                turns: {
                  columns: { position: true, message: true, reply: true },
                  orderBy: { position: "desc" },
                  limit: 10,
                },
              },
            })
          );

          if (!chat) {
            return yield* new ChatNotFoundError();
          }

          const position = (chat.turns[0]?.position ?? 0) + 1;

          const history = chat.turns.reverse().flatMap<ChatMessage>((turn) => [
            { role: "user", content: turn.message },
            { role: "assistant", content: turn.reply },
          ]);

          const answer = yield* Effect.gen(function* () {
            const service = yield* Chat;

            return yield* service.reply(data.message, history);
          }).pipe(
            Effect.provide(OpenRouterChatLive),
            Effect.timeout("60 seconds")
          );

          // The composite key prevents concurrent replies from silently branching.
          yield* databaseQuery(() =>
            db.insert(chatTurn).values({
              chatId: chat.id,
              position,
              message: data.message,
              reply: answer,
            })
          );

          return { reply: answer, position };
        }).pipe(
          Effect.match({
            onSuccess: (value) => ({ ok: true, value }) as const,
            onFailure: (error) => {
              switch (error._tag) {
                case "AuthenticationRateLimited":
                  return { ok: false, reason: "tooManyAttempts" } as const;
                case "ChatNotFoundError":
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
