import {
  Database,
  databaseQuery,
  eq,
  members,
  spaces,
  transaction,
  user,
} from "@papersearch/db";
import { withinRequest } from "@papersearch/telemetry";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { authMiddleware } from "../middleware";
import { runtime } from "../runtime.server";

export const getProfile = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(({ context: { user: person } }) =>
    runtime.runPromise(
      Effect.gen(function* () {
        const { db } = yield* Database;
        const list = databaseQuery(() =>
          db.query.spaces.findMany({
            where: { members: { person: person.id } },
            orderBy: { name: "asc" },
          })
        );

        let rows = yield* list;

        if (!rows.length) {
          yield* transaction(
            Effect.fn(function* (tx) {
              // Recheck membership after concurrent requests finish.
              yield* databaseQuery(() =>
                tx
                  .select({ id: user.id })
                  .from(user)
                  .where(eq(user.id, person.id))
                  .for("update")
              );

              const memberships = yield* databaseQuery(() =>
                tx.$count(members, eq(members.person, person.id))
              );

              if (memberships > 0) {
                return;
              }

              const [row] = yield* databaseQuery(() =>
                tx
                  .insert(spaces)
                  .values({ owner: person.id, name: "Personal" })
                  .onConflictDoNothing()
                  .returning({ id: spaces.id })
              );

              if (row) {
                yield* databaseQuery(() =>
                  tx
                    .insert(members)
                    .values({ space: row.id, person: person.id })
                );
              }
            })
          );

          rows = yield* list;
        }

        const invites = person.emailVerified
          ? yield* databaseQuery(() =>
              db.query.invitations.findMany({
                columns: { id: true },
                where: { email: person.email, expires: { gt: new Date() } },
                with: { workspace: { columns: { name: true } } },
              })
            )
          : [];

        return {
          email: person.email,
          spaces: rows.map((row) => ({
            name: row.name,
            id: row.id,
            admin: row.owner === person.id,
          })),
          invites: invites.map(({ id, workspace }) => ({
            id,
            name: workspace.name,
          })),
        };
      }).pipe(withinRequest),
      {
        signal: getRequest().signal,
      }
    )
  );
