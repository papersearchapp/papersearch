import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

const dates = () => ({
  createdAt: timestamp().notNull().defaultNow(),
  updatedAt: timestamp().notNull().defaultNow(),
});
export const user = pgTable("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().unique().notNull(),
  emailVerified: boolean().default(false).notNull(),
  image: text(),
  ...dates(),
});
const uid = () =>
  text()
    .references(() => user.id, { onDelete: "cascade" })
    .notNull();
export const session = pgTable(
  "session",
  {
    id: text().primaryKey(),
    token: text().unique().notNull(),
    expiresAt: timestamp().notNull(),
    ipAddress: text(),
    userAgent: text(),
    userId: uid(),
    ...dates(),
  },
  (t) => [index().on(t.userId)]
);
export const account = pgTable(
  "account",
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: uid(),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp(),
    refreshTokenExpiresAt: timestamp(),
    scope: text(),
    password: text(),
    ...dates(),
  },
  (t) => [unique().on(t.providerId, t.accountId), index().on(t.userId)]
);
export const verification = pgTable(
  "verification",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp().notNull(),
    ...dates(),
  },
  (t) => [index().on(t.identifier)]
);
export const rateLimit = pgTable("rateLimit", {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint({ mode: "number" }).notNull(),
});
const id = () => uuid().primaryKey().defaultRandom();
export const spaces = pgTable(
  "spaces",
  { id: id(), owner: uid(), name: text().notNull() },
  (t) => [unique().on(t.owner, t.name)]
);
const space = () =>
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
export const documents = pgTable(
  "documents",
  {
    id: id(),
    space: space(),
    name: text().notNull(),
    mime: text().notNull(),
    hash: text().notNull(),
    stage: text({ enum: ["reading", "indexing", "classifying", "saving"] }),
    status: text()
      .$type<
        "uploading" | "queued" | "running" | "ready" | "partial" | "failed"
      >()
      .notNull()
      .default("uploading"),
    created: timestamp().notNull().defaultNow(),
    touched: timestamp().notNull().defaultNow(),
    version: text(),
    revision: integer().default(0).notNull(),
    preview: boolean().default(false).notNull(),
    reason: text(),
    mode: text().notNull().default("all"),
  },
  (t) => [
    unique().on(t.space, t.hash),
    index().on(t.space, t.created),
    index().on(t.status, t.touched),
  ]
);
const doc = () =>
  uuid()
    .notNull()
    .references(() => documents.id, { onDelete: "cascade" });
export const pages = pgTable(
  "pages",
  {
    doc: doc(),
    number: integer().notNull(),
    raw: text().notNull(),
    normalized: text().notNull(),
    layout: jsonb().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.doc, t.number] }),
    index("page_search").using(
      "gin",
      sql`to_tsvector('simple', ${t.normalized})`
    ),
  ]
);
export const metadata = pgTable("metadata", {
  doc: doc().primaryKey(),
  result: jsonb().notNull(),
});
export const deadlines = pgTable(
  "deadlines",
  { doc: doc(), value: text().notNull() },
  (t) => [primaryKey({ columns: [t.doc, t.value] })]
);
export const tags = pgTable(
  "tags",
  { doc: doc(), value: text().notNull() },
  (t) => [primaryKey({ columns: [t.doc, t.value] })]
);
export const correspondents = pgTable("correspondents", {
  doc: doc().primaryKey(),
  value: text().notNull(),
});
export const chunks = pgTable(
  "chunks",
  { doc: doc(), key: text().notNull(), data: jsonb().notNull() },
  (t) => [primaryKey({ columns: [t.doc, t.key] })]
);
