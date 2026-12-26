import type { Home } from "@papersearch/contracts";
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
import type { ApiResult } from "@/lib/result";
import { authMiddleware } from "../middleware";
import { runtime } from "../runtime.server";

const ensurePersonalWorkspace = Effect.fn("Workspace.ensurePersonalWorkspace")(
  function* (personId: string) {
    yield* transaction(
      Effect.fn(function* (tx) {
        // Recheck membership after concurrent requests finish.
        yield* databaseQuery(() =>
          tx
            .select({ id: user.id })
            .from(user)
            .where(eq(user.id, personId))
            .for("update")
        );

        const memberships = yield* databaseQuery(() =>
          tx.$count(members, eq(members.person, personId))
        );

        if (memberships > 0) {
          return;
        }

        const [workspace] = yield* databaseQuery(() =>
          tx
            .insert(spaces)
            .values({ owner: personId, name: "Personal" })
            .onConflictDoNothing()
            .returning({ id: spaces.id })
        );

        if (workspace) {
          yield* databaseQuery(() =>
            tx.insert(members).values({ space: workspace.id, person: personId })
          );
        }
      })
    );
  }
);

const listWorkspaces = Effect.fn("Workspace.list")(function* (
  personId: string
) {
  const { db } = yield* Database;

  const list = databaseQuery(() =>
    db.query.spaces.findMany({
      where: { members: { person: personId } },
      orderBy: { name: "asc" },
    })
  );

  let workspaces = yield* list;

  if (!workspaces.length) {
    yield* ensurePersonalWorkspace(personId);

    workspaces = yield* list;
  }

  return workspaces.map(({ id, name, owner }) => ({
    id,
    name,
    admin: owner === personId,
  }));
});

const listInvitations = Effect.fn("Workspace.listInvitations")(function* (
  email: string
) {
  const { db } = yield* Database;

  const invitations = yield* databaseQuery(() =>
    db.query.invitations.findMany({
      columns: { id: true },
      where: { email, expires: { gt: new Date() } },
      with: { workspace: { columns: { name: true } } },
    })
  );

  return invitations.map(({ id, workspace }) => ({ id, name: workspace.name }));
});

export const getProfile = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(
    ({ context: { user: person } }): Promise<ApiResult<Home>> =>
      runtime.runPromise(
        Effect.gen(function* () {
          const workspaces = yield* listWorkspaces(person.id);
          const invites = person.emailVerified
            ? yield* listInvitations(person.email)
            : [];

          return {
            ok: true,
            value: { email: person.email, spaces: workspaces, invites },
          } as const;
        }).pipe(withinRequest),
        {
          signal: getRequest().signal,
        }
      )
  );
