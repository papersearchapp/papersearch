import { id } from "@papersearch/contracts";
import {
  and,
  eq,
  gt,
  invitations,
  members,
  spaces,
  user,
} from "@papersearch/db";
import { z } from "zod";
import type { Services } from "./runtime";
import { Problem } from "./runtime";
export async function account({ auth }: Services, headers: Headers) {
  const session = await auth.api.getSession({ headers });
  if (!session?.user) {
    throw new Problem(401, "unauthorized");
  }
  return session.user;
}
type Person = Awaited<ReturnType<typeof account>>;
type DB = Services["db"];
export function createSpace(db: DB, person: string, input: unknown) {
  const name = z.string().trim().min(1).max(64).parse(input);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(spaces)
      .values({ owner: person, name })
      .onConflictDoNothing()
      .returning();
    if (row) {
      await tx.insert(members).values({ space: row.id, person });
    }
    return row;
  });
}
export async function home(db: DB, person: Person) {
  const list = () =>
    db
      .select({ id: spaces.id, name: spaces.name, owner: spaces.owner })
      .from(spaces)
      .innerJoin(members, eq(spaces.id, members.space))
      .where(eq(members.person, person.id))
      .orderBy(spaces.name);
  let rows = await list();
  if (!rows.length) {
    await createSpace(db, person.id, "Personal");
    rows = await list();
  }
  const invites = person.emailVerified
    ? await db
        .select({ name: spaces.name, id: invitations.id })
        .from(invitations)
        .innerJoin(spaces, eq(spaces.id, invitations.space))
        .where(
          and(
            eq(invitations.email, person.email),
            gt(invitations.expires, new Date())
          )
        )
    : [];
  return {
    email: person.email,
    spaces: rows.map((r) => ({
      name: r.name,
      id: r.id,
      admin: r.owner === person.id,
    })),
    invites,
  };
}
export async function accept(db: DB, person: Person, invite: string) {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .delete(invitations)
      .where(
        and(
          eq(invitations.id, id.parse(invite)),
          eq(invitations.email, person.email),
          gt(invitations.expires, new Date())
        )
      )
      .returning();
    if (!row) {
      throw new Problem(404, "missing");
    }
    await tx
      .insert(members)
      .values({ person: person.id, space: row.space })
      .onConflictDoNothing();
  });
}
export async function access(db: DB, person: string, key: string) {
  const [row] = await db
    .select({ owner: spaces.owner, id: spaces.id })
    .from(spaces)
    .innerJoin(members, eq(members.space, spaces.id))
    .where(and(eq(spaces.id, id.parse(key)), eq(members.person, person)));
  if (!row) {
    throw new Problem(403, "forbidden");
  }
  return { space: row.id, admin: row.owner === person };
}
export type Access = Awaited<ReturnType<typeof access>>;
export async function manage(
  db: DB,
  { space, admin }: Access,
  input?: unknown
) {
  if (!admin) {
    throw new Problem(403, "forbidden");
  }
  if (input) {
    const { email } = z.object({ email: z.email().toLowerCase() }).parse(input);
    const expires = new Date(Date.now() + 604_800_000);
    const code = crypto.randomUUID();
    await db
      .insert(invitations)
      .values({ id: code, space, email, expires })
      .onConflictDoUpdate({
        target: [invitations.space, invitations.email],
        set: { id: code, expires },
      });
    return { code };
  }
  return db
    .select({ email: user.email })
    .from(members)
    .innerJoin(user, eq(members.person, user.id))
    .where(eq(members.space, space));
}
