import {
  and,
  databaseQuery,
  eq,
  gt,
  invitations,
  members,
  transaction,
} from "@papersearch/db";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import { WorkspaceNotFound } from "@/error";
import type { ApiResult } from "@/lib/result";
import { authMiddleware, rateLimitMiddleware } from "../middleware";
import { runtime } from "../runtime.server";

export const joinWorkspace = createServerFn({ method: "POST" })
  .middleware([authMiddleware, rateLimitMiddleware("joinWorkspace")])
  .validator(z.strictObject({ code: z.string().trim().pipe(z.uuid()) }))
  .handler(
    ({
      data: { code },
      context: { user, rateLimit },
    }): Promise<ApiResult<{ id: string }>> =>
      runtime.runPromise(
        Effect.gen(function* () {
          yield* rateLimit;

          const { id, email } = user;

          return yield* transaction(
            Effect.fn(function* (tx) {
              const [invite] = yield* databaseQuery(() =>
                tx
                  .delete(invitations)
                  .where(
                    and(
                      eq(invitations.id, code),
                      eq(invitations.email, email),
                      gt(invitations.expires, new Date())
                    )
                  )
                  .returning({ space: invitations.space })
              );

              if (!invite) {
                return yield* new WorkspaceNotFound();
              }

              yield* databaseQuery(() =>
                tx
                  .insert(members)
                  .values({ person: id, space: invite.space })
                  .onConflictDoNothing()
              );

              return { ok: true, value: { id: invite.space } } as const;
            })
          );
        }).pipe(
          Effect.catchTags({
            AuthenticationRateLimited: () =>
              Effect.succeed({ ok: false, reason: "tooManyAttempts" } as const),
            WorkspaceNotFound: () =>
              Effect.succeed({ ok: false, reason: "failure" } as const),
            AuthenticationUnavailable: unavailable,
            TransactionFailed: unavailable,
            QueryFailed: unavailable,
          })
        ),
        { signal: getRequest().signal }
      )
  );

function unavailable() {
  return Effect.succeed({ ok: false, reason: "serviceUnavailable" } as const);
}
