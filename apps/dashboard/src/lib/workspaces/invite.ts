import { Database, databaseQuery, invitations } from "@papersearch/db";
import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import z from "zod";
import { UserNotOwnerError } from "../errors";
import { authMiddleware } from "../middleware";
import { runtime } from "../runtime.server";

export const inviteMemberToWorkspace = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    z.object({
      email: z.email(),
      spaceId: z.uuid(),
    })
  )
  .handler(async ({ data: { email, spaceId }, context: { user } }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const { db } = yield* Database;

        // Check whether the user own the workspace
        const workspace = yield* databaseQuery(() =>
          db.query.spaces.findFirst({
            where: {
              id: spaceId,
              owner: user.id,
            },
          })
        );

        if (!workspace) {
          return yield* new UserNotOwnerError();
        }

        // Create the invitation
        const invitation = yield* databaseQuery(() =>
          db
            .insert(invitations)
            .values({
              email,
              space: spaceId,
              expires: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7), // 7 days
            })
            .returning()
        );

        return invitation[0];
      })
    )
  );
