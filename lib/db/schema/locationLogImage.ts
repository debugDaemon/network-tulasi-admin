import { int, snakeCase, text } from "drizzle-orm/sqlite-core";

import { user } from "./auth-schema";
import { locationLog } from "./locationLog";
import { auditTimestamps } from "./timestamps";

// An image attached to a location log, plus the user who uploaded it.
export const locationLogImage = snakeCase.table("location_log_image", {
    id: int().primaryKey({ autoIncrement: true }),
    // Unique storage key of the uploaded file
    key: text().notNull().unique(),

    userId: int().notNull().references(() => user.id),

    locationLogId: int().notNull().references(() => locationLog.id),
    ...auditTimestamps()
});
