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
import type { SchemaRelations } from "../relations";

import { id, spaces } from "./workspaces";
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
    space: uuid()
      .references(() => spaces.id, { onDelete: "cascade" })
      .notNull(),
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

export const documentRelations = (r: SchemaRelations) => ({
  documents: {
    workspace: r.one.spaces({
      from: r.documents.space,
      to: r.spaces.id,
      optional: false,
    }),
    pages: r.many.pages(),
    metadata: r.one.metadata(),
    deadlines: r.many.deadlines(),
    tags: r.many.tags(),
    correspondent: r.one.correspondents(),
    chunks: r.many.chunks(),
  },
  pages: {
    document: r.one.documents({
      from: r.pages.doc,
      to: r.documents.id,
      optional: false,
    }),
  },
  metadata: {
    document: r.one.documents({
      from: r.metadata.doc,
      to: r.documents.id,
      optional: false,
    }),
  },
  deadlines: {
    document: r.one.documents({
      from: r.deadlines.doc,
      to: r.documents.id,
      optional: false,
    }),
  },
  tags: {
    document: r.one.documents({
      from: r.tags.doc,
      to: r.documents.id,
      optional: false,
    }),
  },
  correspondents: {
    document: r.one.documents({
      from: r.correspondents.doc,
      to: r.documents.id,
      optional: false,
    }),
  },
  chunks: {
    document: r.one.documents({
      from: r.chunks.doc,
      to: r.documents.id,
      optional: false,
    }),
  },
});
