import { int, real, snakeCase, text } from "drizzle-orm/sqlite-core";

export const location = snakeCase.table("location", {
    id: int().primaryKey({ autoIncrement: true }),
    name: text().notNull().unique(),
    slug: text().notNull().unique(),
    description: text().notNull(),
    lat: real().notNull(),
    lng: real().notNull(),
    // Store the creation time as Unix epoch seconds; use the current time when inserting a row.
    createdAt: int().notNull().$default(() => Math.floor(Date.now() / 1000)),
    // Store the last-updated time as Unix epoch seconds; set it on insert and refresh it on update.
    updatedAt: int().notNull().$default(() => Math.floor(Date.now() / 1000)).$onUpdate(() => Math.floor(Date.now() / 1000))
});
