import { Identity } from "@papersearch/auth";
import { email, id } from "@papersearch/contracts";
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
  user,
} from "@papersearch/db";
import { Effect, Schema } from "effect";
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

const spaceName = Schema.Trim.check(Schema.isBetweenLength(1, 64));

export const createSpace = Effect.fn("Workspace.create")(function* (
  person: string,
  input: unknown
) {
  const name = yield* Schema.decodeUnknownEffect(spaceName)(input).pipe(
    Effect.mapError(() => invalid)
  );

  const identity = yield* Identity;
  return yield* identity.createSpace(person, name);
});

export const accept = Effect.fn("Workspace.accept")(function* (
  person: Person,
  input: unknown
) {
  const invite = yield* Schema.decodeUnknownEffect(id)(input).pipe(
    Effect.mapError(() => invalid)
  );

  yield* transaction(
    Effect.fn(function* (tx) {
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

      yield* databaseQuery(() =>
        tx
          .insert(members)
          .values({ person: person.id, space: row.space })
          .onConflictDoNothing()
      );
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

  const [row] = yield* databaseQuery(() =>
    db
      .select({ owner: spaces.owner, id: spaces.id })
      .from(spaces)
      .innerJoin(members, eq(members.space, spaces.id))
      .where(and(eq(spaces.id, space), eq(members.person, person.id)))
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
    db
      .select({ email: user.email })
      .from(members)
      .innerJoin(user, eq(members.person, user.id))
      .where(eq(members.space, space))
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
