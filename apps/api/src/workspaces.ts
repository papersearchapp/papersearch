import { Identity } from "@papersearch/auth";
import { email, id } from "@papersearch/contracts";
import {
  and,
  Database,
  databaseQuery,
  eq,
  gt,
  inArray,
  invitations,
  members,
  ne,
  spaces,
  transaction,
  user,
} from "@papersearch/db";
import { Config, Effect, Schema } from "effect";
import { invalid, Problem } from "./error";

const forbidden = new Problem({ status: 403, code: "forbidden" });

export const account = Effect.fn("Account.session")(function* (
  headers: Headers
) {
  const { session } = yield* Identity;
  const person = yield* session(headers);

  if (!person) {
    return yield* Effect.fail(
      new Problem({ status: 401, code: "unauthorized" })
    );
  }

  return person;
});

type Person = Effect.Success<ReturnType<typeof account>>;

export const workspaceLimit = (
  key: "MAX_USER_WORKSPACES" | "MAX_USER_MEMBER_IN_WORKSPACE"
) =>
  Config.schema(
    Schema.String.check(Schema.isPattern(/^[0-9]*$/u), Schema.isMaxLength(15)),
    key
  ).pipe(Config.withDefault(""), Config.map(Number));

export const workspaceProfile = Effect.fn("Workspace.home")(function* (
  person: Person
) {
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
            tx.insert(members).values({ space: row.id, person: person.id })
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
    invites: invites.map((invite) => ({
      id: invite.id,
      name: invite.workspace.name,
    })),
  };
});

const spaceName = Schema.Trim.check(Schema.isBetweenLength(1, 64));

export const createSpace = Effect.fn("Workspace.create")(function* (
  person: string,
  input: unknown
) {
  const name = yield* Schema.decodeUnknownEffect(spaceName)(input).pipe(
    Effect.mapError(() => invalid)
  );

  const limit = yield* workspaceLimit("MAX_USER_WORKSPACES");

  return yield* transaction(
    Effect.fn(function* (tx) {
      if (limit > 0) {
        // Serialize quota checks for this owner until the insert commits.
        yield* databaseQuery(() =>
          tx
            .select({ id: user.id })
            .from(user)
            .where(eq(user.id, person))
            .for("update")
        );

        const owned = yield* databaseQuery(() =>
          tx.$count(spaces, eq(spaces.owner, person))
        );

        if (owned >= limit) {
          return yield* new Problem({ status: 403, code: "workspace_limit" });
        }
      }

      const [row] = yield* databaseQuery(() =>
        tx
          .insert(spaces)
          .values({ owner: person, name })
          .onConflictDoNothing()
          .returning({ id: spaces.id })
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

export const accept = Effect.fn("Workspace.accept")(function* (
  person: Person,
  input: unknown
) {
  const invite = yield* Schema.decodeUnknownEffect(id)(input).pipe(
    Effect.mapError(() => invalid)
  );

  const limit = yield* workspaceLimit("MAX_USER_MEMBER_IN_WORKSPACE");

  yield* transaction(
    Effect.fn(function* (tx) {
      if (limit > 0) {
        yield* databaseQuery(() =>
          tx
            .select({ id: user.id })
            .from(user)
            .where(eq(user.id, person.id))
            .for("update")
        );
      }

      const [row] = yield* databaseQuery(() =>
        tx
          .delete(invitations)
          .where(
            and(
              eq(invitations.id, invite),
              eq(invitations.email, person.email),
              gt(invitations.expires, new Date())
            )
          )
          .returning()
      );

      if (!row) {
        return yield* Effect.fail(
          new Problem({ status: 404, code: "missing" })
        );
      }

      const [joined] = yield* databaseQuery(() =>
        tx
          .insert(members)
          .values({ person: person.id, space: row.space })
          .onConflictDoNothing()
          .returning({ space: members.space })
      );

      if (!(joined && limit)) {
        return;
      }

      // Count the new membership too. A failure rolls back invitation consumption.
      const external = tx
        .select({ id: spaces.id })
        .from(spaces)
        .where(ne(spaces.owner, person.id));

      const count = yield* databaseQuery(() =>
        tx.$count(
          members,
          and(eq(members.person, person.id), inArray(members.space, external))
        )
      );

      if (count > limit) {
        return yield* new Problem({ status: 403, code: "membership_limit" });
      }
    })
  );
});

export const access = Effect.fn("Workspace.access")(function* (
  headers: Headers,
  key: string
) {
  const person = yield* account(headers);
  const space = yield* Schema.decodeUnknownEffect(id)(key).pipe(
    Effect.mapError(() => invalid)
  );

  const { db } = yield* Database;

  const row = yield* databaseQuery(() =>
    db.query.spaces.findFirst({
      columns: { owner: true, id: true },
      where: { id: space, members: { person: person.id } },
    })
  );

  if (!row) {
    return yield* Effect.fail(forbidden);
  }

  return { space: row.id, admin: row.owner === person.id };
});

export type Access = Effect.Success<ReturnType<typeof access>>;

export const listMembers = Effect.fn("Workspace.members")(function* ({
  space,
  admin,
}: Access) {
  if (!admin) {
    return yield* Effect.fail(forbidden);
  }

  const { db } = yield* Database;
  return yield* databaseQuery(() =>
    db.query.user.findMany({
      columns: { email: true },
      where: { memberships: { space } },
    })
  );
});

export const inviteMember = Effect.fn("Workspace.invite")(function* (
  { space, admin }: Access,
  input: unknown
) {
  if (!admin) {
    return yield* Effect.fail(forbidden);
  }

  const { db } = yield* Database;
  const parsed = yield* Schema.decodeUnknownEffect(Schema.Struct({ email }))(
    input
  ).pipe(Effect.mapError(() => invalid));
  const expires = new Date(Date.now() + 604_800_000);
  const code = crypto.randomUUID();

  yield* databaseQuery(() =>
    db
      .insert(invitations)
      .values({ id: code, space, email: parsed.email.toLowerCase(), expires })
      .onConflictDoUpdate({
        target: [invitations.space, invitations.email],
        set: { id: code, expires },
      })
  );

  return { code };
});
