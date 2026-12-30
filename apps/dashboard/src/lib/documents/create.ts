import { Database, databaseQuery, document } from "@pilot/db";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { rateLimitMiddleware, spaceMiddleware } from "../middleware";
import type { ApiResult } from "../result";
import { runtime } from "../runtime.server";
import { documentFields } from "./fields";

export const createDocument = createServerFn({ method: "POST" })
  .middleware([spaceMiddleware, rateLimitMiddleware("createDocument")])
  .validator(documentFields)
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
              .insert(document)
              .values({
                id,
                spaceId: context.space.id,
                title: data.title,
                rawFileUrl: data.rawFileUrl,
                text: data.text ?? "",
                tags: data.tags ?? [],
              })
              .returning({
                id: document.id,
                title: document.title,
                createdAt: document.createdAt,
              })
          );

          return item;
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
