import { modes, stages, statuses } from "@papersearch/contracts";
import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

import { id, space } from "./workspaces";
export const documentStatus = pgEnum("document_status", [
  ...statuses,
  "deleting",
]);

export const documentStage = pgEnum("document_stage", stages);

export const retryMode = pgEnum("retry_mode", modes);

export const documents = pgTable(
  "documents",
  {
    id: id(),
    space: space(),
    name: text().notNull(),
    mime: text().notNull(),
    hash: text().notNull(),
    stage: documentStage(),
    status: documentStatus().notNull().default("uploading"),
    created: timestamp().notNull().defaultNow(),
    touched: timestamp().notNull().defaultNow(),
    version: text(),
    revision: integer().default(0).notNull(),
    preview: boolean().default(false).notNull(),
    reason: text(),
    mode: retryMode().notNull().default("all"),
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
