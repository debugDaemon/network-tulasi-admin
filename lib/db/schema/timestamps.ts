import { sql } from "drizzle-orm";
import { int } from "drizzle-orm/sqlite-core";

// Date column stored as integer Unix milliseconds; Drizzle reads and writes it as a `Date`.
export function timestamp() {
    return int({ mode: "timestamp_ms" });
}

// Spreadable `createdAt`/`updatedAt` columns; both default to the current time and `updatedAt` refreshes on every update.
export function auditTimestamps() {
    // SQLite expression for the current time in milliseconds
    const now = sql`(cast(unixepoch('subsecond') * 1000 as integer))`;
    return {
        createdAt: timestamp().notNull().default(now),
        updatedAt: timestamp().notNull().default(now).$onUpdate(() => new Date())
    };
}
