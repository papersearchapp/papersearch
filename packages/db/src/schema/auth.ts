import { relations } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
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
  twoFactorEnabled: boolean().default(false).notNull(),
  image: text(),
  ...dates(),
});

export const uid = () =>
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

// Better Auth stores pending enrollment and verification lockouts here.
export const twoFactor = pgTable(
  "twoFactor",
  {
    id: text().primaryKey(),
    userId: uid().unique(),
    secret: text().notNull(),
    backupCodes: text().notNull(),
    verified: boolean().default(false).notNull(),
    failedVerificationCount: integer().default(0).notNull(),
    lockedUntil: timestamp(),
  },
  (t) => [index().on(t.secret)]
);

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}));

export const twoFactorRelations = relations(twoFactor, ({ one }) => ({
  user: one(user, { fields: [twoFactor.userId], references: [user.id] }),
}));
