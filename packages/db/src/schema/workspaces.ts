import {
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

import { uid } from "./auth";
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
