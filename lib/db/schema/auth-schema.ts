import { defineRelationsPart } from "drizzle-orm";
import { index, int, snakeCase, text } from "drizzle-orm/sqlite-core";

import { auditTimestamps, timestamp } from "./timestamps";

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
