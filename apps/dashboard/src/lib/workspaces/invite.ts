import { Database, databaseQuery, issueInvitation } from "@papersearch/db";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
import type { ApiResult } from "@/lib/result";
import { authMiddleware, rateLimitMiddleware } from "../middleware";
import { runtime } from "../runtime.server";

export const inviteMemberToWorkspace = createServerFn({ method: "POST" })
  .middleware([authMiddleware, rateLimitMiddleware("inviteMember")])
  .validator(
    z.strictObject({
      email: z.string().trim().max(254).toLowerCase().pipe(z.email()),
      spaceId: z.uuid(),
    })
  )
  .handler(
    ({
      data: { email, spaceId },
      context: { user, rateLimit },
    }): Promise<ApiResult<{ code: string }>> =>
      runtime.runPromise(
        Effect.gen(function* () {
          yield* rateLimit;

          const { db } = yield* Database;

          const workspace = yield* databaseQuery(() =>
            db.query.spaces.findFirst({
              columns: { id: true },
              where: {
                id: spaceId,
                owner: user.id,
                members: { person: user.id },
              },
            })
          );

          if (!workspace) {
            return { ok: false, reason: "inviteOwnerOnly" } as const;
          }

          const invitation = yield* issueInvitation(spaceId, email);

          if (!invitation) {
            return { ok: false, reason: "duplicate" } as const;
          }

          return { ok: true, value: invitation } as const;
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
