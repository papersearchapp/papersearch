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
import { Effect } from "effect";
import z from "zod";
import { WorkspaceNotFound } from "@/error";
import { authMiddleware, rateLimitMiddleware } from "../middleware";
import { runtime } from "../runtime.server";

export const joinWorkspace = createServerFn({ method: "POST" })
  .validator(
    z.object({
      spaceId: z.uuid(),
    })
  )
  .middleware([authMiddleware, rateLimitMiddleware("joinWorkspace")])
  .handler(async ({ data, context }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        yield* context.rateLimit;

        const { id, email } = context.user;

        return yield* transaction(
          Effect.fn(function* (tx) {
            const [invite] = yield* databaseQuery(() =>
              tx
                .delete(invitations)
                .where(
                  and(
                    eq(invitations.space, data.spaceId),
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
              tx.insert(members).values({ person: id, space: invite.space })
            );

            return { success: true };
          })
        );
      }).pipe(
        Effect.catchTags({
          AuthenticationRateLimited: () =>
            Effect.succeed({ success: false, error: "ratelimit" }),
          WorkspaceNotFound: () =>
            Effect.succeed({ success: false, error: "not_found" }),
          AuthenticationUnavailable: () =>
            Effect.succeed({ success: false, error: "auth_unavailable" }),
          TransactionFailed: () =>
            Effect.succeed({ success: false, error: "query_failed" }),
          QueryFailed: () =>
            Effect.succeed({ success: false, error: "query_failed" }),
        })
      )
    )
  );
