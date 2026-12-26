import {
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { SchemaRelations } from "../relations";

import { uid } from "./auth";
export const id = () => uuid().primaryKey().defaultRandom();

export const spaces = pgTable(
  "spaces",
  {
    id: id(),
    owner: uid(),
    name: text().notNull(),
  },
  (t) => [unique().on(t.owner, t.name)]
);

export const members = pgTable(
  "members",
  {
    space: uuid()
      .references(() => spaces.id, { onDelete: "cascade" })
      .notNull(),
    person: uid(),
  },
  (t) => [primaryKey({ columns: [t.space, t.person] }), index().on(t.person)]
);

export const invitations = pgTable(
  "invitations",
  {
    id: id(),
    email: text().notNull(),
    space: uuid()
      .references(() => spaces.id, { onDelete: "cascade" })
      .notNull(),
    expires: timestamp().notNull(),
  },
  (t) => [unique().on(t.space, t.email), index().on(t.email, t.expires)]
);

export const workspaceRelations = (r: SchemaRelations) => ({
  members: {
    workspace: r.one.spaces({
      from: r.members.space,
      to: r.spaces.id,
      optional: false,
    }),
    user: r.one.user({
      from: r.members.person,
      to: r.user.id,
      optional: false,
    }),
  },
  invitations: {
    workspace: r.one.spaces({
      from: r.invitations.space,
      to: r.spaces.id,
      optional: false,
    }),
  },
  spaces: {
    ownerUser: r.one.user({
      from: r.spaces.owner,
      to: r.user.id,
      optional: false,
    }),
    members: r.many.members(),
    invitations: r.many.invitations(),
    documents: r.many.documents(),
  },
});
