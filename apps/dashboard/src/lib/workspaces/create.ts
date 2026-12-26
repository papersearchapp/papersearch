import {
  databaseQuery,
  eq,
  members,
  spaces,
  transaction,
  user,
} from "@papersearch/db";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Config, Effect, Schema } from "effect";
import { z } from "zod";
import { authMiddleware, rateLimitMiddleware } from "../middleware";
import type { ApiResult } from "../result";
import { runtime } from "../runtime.server";

export const createWorkspace = createServerFn({ method: "POST" })
  .middleware([authMiddleware, rateLimitMiddleware("createWorkspace")])
  .validator(z.strictObject({ name: z.string().trim().min(1).max(64) }))
  .handler(
    ({
      data,
      context: { user: person, rateLimit },
    }): Promise<ApiResult<{ id: string }>> =>
      runtime.runPromise(
        Effect.gen(function* () {
          yield* rateLimit;

          const limit = yield* Config.schema(
            Schema.String.check(
              Schema.isPattern(/^[0-9]*$/u),
              Schema.isMaxLength(15)
            ),
            "MAX_USER_WORKSPACES"
          ).pipe(Config.withDefault(""), Config.map(Number));

          return yield* transaction(
            Effect.fn(function* (tx) {
              if (limit > 0) {
                // Serialize quota checks for this owner until the insert commits.
                yield* databaseQuery(() =>
                  tx
                    .select({ id: user.id })
                    .from(user)
                    .where(eq(user.id, person.id))
                    .for("update")
                );

                const owned = yield* databaseQuery(() =>
                  tx.$count(spaces, eq(spaces.owner, person.id))
                );

                if (owned >= limit) {
                  return { ok: false, reason: "workspaceLimit" } as const;
                }
              }

              const [row] = yield* databaseQuery(() =>
                tx
                  .insert(spaces)
                  .values({ owner: person.id, name: data.name })
                  .onConflictDoNothing()
                  .returning({ id: spaces.id })
              );

              if (!row) {
                return { ok: false, reason: "workspaceDuplicate" } as const;
              }

              yield* databaseQuery(() =>
                tx.insert(members).values({ space: row.id, person: person.id })
              );

              return { ok: true, value: row } as const;
            })
          );
        }).pipe(
          Effect.catchTags({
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
