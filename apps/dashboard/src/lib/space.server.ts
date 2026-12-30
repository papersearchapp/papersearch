import { Database, databaseQuery, member, space, transaction } from "@pilot/db";
import { Effect } from "effect";
import { WorkspaceNotFoundError } from "../error";

export const checkWorkspace = Effect.fn("dashboard/CheckWorkspace")(function* ({
  spaceId,
  userId,
}: {
  spaceId: string;
  userId: string;
}) {
  const { db } = yield* Database;

  const workspace = yield* databaseQuery(() =>
    db.query.space.findFirst({
      where: {
        id: spaceId,
        members: {
          userId,
        },
      },
    })
  );

  if (!workspace) {
    return yield* new WorkspaceNotFoundError();
  }

  return workspace;
});

export const listSpaces = Effect.fn("dashboard/ListSpaces")(function* (
  userId: string
) {
  const { db } = yield* Database;

  return yield* databaseQuery(() =>
    db.query.space.findMany({
      columns: { id: true, name: true },
      where: { members: { userId } },
      orderBy: { name: "asc", id: "asc" },
    })
  );
});

export const createSpace = Effect.fn("dashboard/CreateSpace")(function* (
  userId: string,
  name: string
) {
  const spaceId = crypto.randomUUID();

  return yield* transaction((tx) =>
    Effect.gen(function* () {
      yield* databaseQuery(() =>
        tx.insert(space).values({ id: spaceId, name })
      );

      yield* databaseQuery(() => tx.insert(member).values({ userId, spaceId }));

      return spaceId;
    })
  );
});
