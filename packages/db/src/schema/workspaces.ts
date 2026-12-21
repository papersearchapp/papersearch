import { relations } from "drizzle-orm";
import {
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

import { account, session, twoFactor, uid, user } from "./auth";
export const id = () => uuid().primaryKey().defaultRandom();

export const spaces = pgTable(
  "spaces",
  { id: id(), owner: uid(), name: text().notNull() },
  (t) => [unique().on(t.owner, t.name)]
);

export const space = () =>
  uuid()
    .references(() => spaces.id, { onDelete: "cascade" })
    .notNull();

export const members = pgTable(
  "members",
  { space: space(), person: uid() },
  (t) => [primaryKey({ columns: [t.space, t.person] }), index().on(t.person)]
);

export const invitations = pgTable(
  "invitations",
  {
    id: id(),
    email: text().notNull(),
    space: space(),
    expires: timestamp().notNull(),
  },
  (t) => [unique().on(t.space, t.email)]
);

export const userRelations = relations(user, ({ many, one }) => ({
  sessions: many(session),
  accounts: many(account),
  twoFactor: one(twoFactor),
  ownedSpaces: many(spaces),
  memberships: many(members),
}));

export const membersRelations = relations(members, ({ one }) => ({
  workspace: one(spaces, { fields: [members.space], references: [spaces.id] }),
  user: one(user, { fields: [members.person], references: [user.id] }),
}));

export const invitationsRelations = relations(invitations, ({ one }) => ({
  workspace: one(spaces, {
    fields: [invitations.space],
    references: [spaces.id],
  }),
}));
