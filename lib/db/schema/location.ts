import { int, real, snakeCase, text } from "drizzle-orm/sqlite-core";

import { user } from "./auth-schema";
import { auditTimestamps } from "./timestamps";

export const location = snakeCase.table("location", {
    id: int().primaryKey({ autoIncrement: true }),
    name: text().notNull().unique(),
    slug: text().notNull().unique(),
    description: text().notNull(),
    lat: real().notNull(),
    lng: real().notNull(),
    userId: int().notNull().references(() => user.id),
    ...auditTimestamps()
});
