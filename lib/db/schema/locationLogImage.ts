import { int, snakeCase, text } from "drizzle-orm/sqlite-core";

import { user } from "./auth-schema";
import { locationLog } from "./locationLog";
import { auditTimestamps } from "./timestamps";

export const locationLogImage = snakeCase.table("location_log_image", {
    id: int().primaryKey({ autoIncrement: true }),
    key: text().notNull().unique(),

    userId: int().notNull().references(() => user.id),

    locationLogId: int().notNull().references(() => locationLog.id),
    ...auditTimestamps()
});
