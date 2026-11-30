import { int, real, snakeCase, text } from "drizzle-orm/sqlite-core";

import { user } from "./auth-schema";
import { auditTimestamps } from "./timestamps";

// A named place; `slug` is its unique URL-friendly identifier and `userId` is the creator.
export const location = snakeCase.table("location", {
    id: int().primaryKey({ autoIncrement: true }),
    name: text().notNull().unique(),
    slug: text().notNull().unique(),
    description: text().notNull(),
    // Coordinates in decimal degrees
    lat: real().notNull(),
    lng: real().notNull(),
    userId: int().notNull().references(() => user.id),
    ...auditTimestamps()
});
