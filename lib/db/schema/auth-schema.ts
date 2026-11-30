import { defineRelationsPart } from "drizzle-orm";
import { index, int, snakeCase, text } from "drizzle-orm/sqlite-core";

import { auditTimestamps, timestamp } from "./timestamps";

// Tables below follow Better Auth's core schema (ids are autoincrement integers, see lib/auth.ts).

// Registered users
export const user = snakeCase.table("user", {
    id: int().primaryKey({ autoIncrement: true }),
    name: text().notNull(),
    email: text().notNull().unique(),
    emailVerified: int({ mode: "boolean" })
        .default(false)
        .notNull(),
    image: text(),
    ...auditTimestamps()
});

// Active login sessions; deleted along with their user
export const session = snakeCase.table(
    "session",
    {
        id: int().primaryKey({ autoIncrement: true }),
        expiresAt: timestamp().notNull(),
        token: text().notNull().unique(),
        ...auditTimestamps(),
        ipAddress: text(),
        userAgent: text(),
        userId: int()
            .notNull()
            .references(() => user.id, { onDelete: "cascade" })
    },
    table => [index("session_userId_idx").on(table.userId)]
);

// Linked sign-in providers (e.g. GitHub) per user, with their OAuth tokens
export const account = snakeCase.table(
    "account",
    {
        id: int().primaryKey({ autoIncrement: true }),
        accountId: text().notNull(),
        providerId: text().notNull(),
        userId: int()
            .notNull()
            .references(() => user.id, { onDelete: "cascade" }),
        accessToken: text(),
        refreshToken: text(),
        idToken: text(),
        accessTokenExpiresAt: timestamp(),
        refreshTokenExpiresAt: timestamp(),
        scope: text(),
        password: text(),
        ...auditTimestamps()
    },
    table => [index("account_userId_idx").on(table.userId)]
);

// Short-lived verification records (e.g. OAuth state, email tokens)
export const verification = snakeCase.table(
    "verification",
    {
        id: int().primaryKey({ autoIncrement: true }),
        identifier: text().notNull(),
        value: text().notNull(),
        expiresAt: timestamp().notNull(),
        ...auditTimestamps()
    },
    table => [index("verification_identifier_idx").on(table.identifier)]
);

// Relations used by Drizzle relational queries: a user has many sessions and accounts
export const authRelations = defineRelationsPart(
    { user, session, account, verification },
    r => ({
        user: {
            sessions: r.many.session({ from: r.user.id, to: r.session.userId }),
            accounts: r.many.account({ from: r.user.id, to: r.account.userId })
        },
        session: {
            user: r.one.user({ from: r.session.userId, to: r.user.id })
        },
        account: {
            user: r.one.user({ from: r.account.userId, to: r.user.id })
        }
    })
);
