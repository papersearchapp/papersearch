import {
  and,
  Database,
  databaseQuery,
  eq,
  gt,
  invitations,
  members,
  spaces,
  transaction,
} from "@papersearch/db";
import { Effect } from "effect";

export interface Person {
  email: string;
  emailVerified: boolean;
  id: string;
}

export const insertSpace = Effect.fn("Workspace.insert")(function* (
  person: string,
  name: string
) {
  return yield* transaction(
    Effect.fn(function* (tx) {
      const [row] = yield* databaseQuery(() =>
        tx
          .insert(spaces)
          .values({ owner: person, name })
          .onConflictDoNothing()
          .returning()
      );

      if (row) {
        yield* databaseQuery(() =>
          tx.insert(members).values({ space: row.id, person })
        );
      }

      return row;
    })
  );
});

export const profile = Effect.fn("Workspace.home")(function* (person: Person) {
  const { db } = yield* Database;
  const list = databaseQuery(() =>
    db
      .select({ id: spaces.id, name: spaces.name, owner: spaces.owner })
      .from(spaces)
      .innerJoin(members, eq(spaces.id, members.space))
      .where(eq(members.person, person.id))
      .orderBy(spaces.name)
  );

  let rows = yield* list;
  if (!rows.length) {
    yield* insertSpace(person.id, "Personal");
    rows = yield* list;
  }

  const invites = person.emailVerified
    ? yield* databaseQuery(() =>
        db
          .select({ name: spaces.name, id: invitations.id })
          .from(invitations)
          .innerJoin(spaces, eq(spaces.id, invitations.space))
          .where(
            and(
              eq(invitations.email, person.email),
              gt(invitations.expires, new Date())
            )
          )
      )
    : [];

  return {
    email: person.email,
    spaces: rows.map((row) => ({
      name: row.name,
      id: row.id,
      admin: row.owner === person.id,
    })),
    invites,
  };
});
