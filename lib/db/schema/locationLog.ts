import { int, real, snakeCase, text } from "drizzle-orm/sqlite-core";

import { user } from "./auth-schema";
import { location } from "./location";
import { auditTimestamps, timestamp } from "./timestamps";

// A log entry recorded at a location by a user, covering the period `startedAt` to `endedAt`.
export const locationLog = snakeCase.table("location_log", {
    id: int().primaryKey({ autoIncrement: true }),
    name: text().notNull().unique(),
    description: text().notNull(),
    // Coordinates in decimal degrees where the log was recorded
    lat: real().notNull(),
    lng: real().notNull(),
    startedAt: timestamp().notNull(),
    endedAt: timestamp().notNull(),
    locationId: int().notNull().references(() => location.id),
    userId: int().notNull().references(() => user.id),

    ...auditTimestamps()
});
