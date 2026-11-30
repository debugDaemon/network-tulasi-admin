import { int, real, snakeCase, text } from "drizzle-orm/sqlite-core";

import { location } from "./location";

export const locationLog = snakeCase.table("location_log", {
    id: int().primaryKey({ autoIncrement: true }),
    name: text().notNull().unique(),
    description: text().notNull(),
    lat: real().notNull(),
    lng: real().notNull(),
    startedAt: int().notNull(),
    endedAt: int().notNull(),
    locationId: int().notNull().references(() => location.id),
    // Store the creation time as Unix epoch seconds; use the current time when inserting a row.
    createdAt: int().notNull().$default(() => Math.floor(Date.now() / 1000)),
    // Store the last-updated time as Unix epoch seconds; set it on insert and refresh it on update.
    updatedAt: int().notNull().$default(() => Math.floor(Date.now() / 1000)).$onUpdate(() => Math.floor(Date.now() / 1000))
});
