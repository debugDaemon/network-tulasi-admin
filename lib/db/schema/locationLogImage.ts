import { int, snakeCase, text } from "drizzle-orm/sqlite-core";

import { locationLog } from "./locationLog";

export const locationLogImage = snakeCase.table("location_log_image", {
    id: int().primaryKey({ autoIncrement: true }),
    key: text().notNull().unique(),

    locationLogId: int().notNull().references(() => locationLog.id),
    // Store the creation time as Unix epoch seconds; use the current time when inserting a row.
    createdAt: int().notNull().$default(() => Math.floor(Date.now() / 1000)),
    // Store the last-updated time as Unix epoch seconds; set it on insert and refresh it on update.
    updatedAt: int().notNull().$default(() => Math.floor(Date.now() / 1000)).$onUpdate(() => Math.floor(Date.now() / 1000))
});
