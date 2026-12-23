import { Database, databaseQuery, invitations } from "@papersearch/db";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { z } from "zod";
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
  .handler(({ data: { email, spaceId }, context: { user, rateLimit } }) =>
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

        const member = yield* databaseQuery(() =>
          db.query.members.findFirst({
            columns: { space: true },
            where: { space: spaceId, user: { email } },
          })
        );

        if (member) {
          return { ok: false, reason: "duplicate" } as const;
        }

        const code = crypto.randomUUID();
        const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

        yield* databaseQuery(() =>
          db
            .insert(invitations)
            .values({ id: code, email, space: spaceId, expires })
            .onConflictDoUpdate({
              target: [invitations.space, invitations.email],
              set: { id: code, expires },
            })
        );

        return { ok: true, value: { code } } as const;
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
