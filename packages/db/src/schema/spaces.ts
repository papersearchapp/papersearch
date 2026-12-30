import {
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { SchemaRelations } from "../relations";
import { uid } from "./auth";

export const space = pgTable("space", {
  id: text().primaryKey(),
  name: text().notNull(),
  createdAt: timestamp().notNull().defaultNow(),
});

const spaceId = () =>
  text()
    .references(() => space.id, { onDelete: "cascade" })
    .notNull();

export const member = pgTable(
  "member",
  {
    userId: uid(),
    spaceId: spaceId(),
    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.spaceId] }), index().on(t.spaceId)]
);

export const document = pgTable(
  "document",
  {
    id: text().primaryKey(),
    spaceId: spaceId(),
    rawFileUrl: text().notNull(),
    title: text().notNull(),
    text: text().notNull(),
    tags: text().array().notNull().default([]),
    createdAt: timestamp().notNull().defaultNow(),
    updatedAt: timestamp().notNull().defaultNow(),
  },
  (t) => [index().on(t.spaceId)]
);

export const chat = pgTable(
  "chat",
  {
    id: text().primaryKey(),
    userId: text().notNull(),
    spaceId: text().notNull(),
    title: text().notNull(),
    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      columns: [t.userId, t.spaceId],
      foreignColumns: [member.userId, member.spaceId],
    }).onDelete("cascade"),
    index().on(t.userId, t.spaceId),
  ]
);

export const chatTurn = pgTable(
  "chatTurn",
  {
    chatId: text()
      .notNull()
      .references(() => chat.id, { onDelete: "cascade" }),
    position: integer().notNull(),
    message: text().notNull(),
    reply: text().notNull(),
    createdAt: timestamp().notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.chatId, t.position] })]
);

export const spaceRelations = (r: SchemaRelations) => ({
  space: {
    members: r.many.member(),
    documents: r.many.document(),
  },
  member: {
    user: r.one.user({ from: r.member.userId, to: r.user.id, optional: false }),
    space: r.one.space({
      from: r.member.spaceId,
      to: r.space.id,
      optional: false,
    }),
  },
  document: {
    space: r.one.space({
      from: r.document.spaceId,
      to: r.space.id,
      optional: false,
    }),
  },
  chat: {
    turns: r.many.chatTurn(),
  },
  chatTurn: {
    chat: r.one.chat({
      from: r.chatTurn.chatId,
      to: r.chat.id,
      optional: false,
    }),
  },
});
