import { sql } from "drizzle-orm";
import { int } from "drizzle-orm/sqlite-core";

export function timestamp() {
    return int({ mode: "timestamp_ms" });
}

export function auditTimestamps() {
    const now = sql`(cast(unixepoch('subsecond') * 1000 as integer))`;
    return {
        createdAt: timestamp().notNull().default(now),
        updatedAt: timestamp().notNull().default(now).$onUpdate(() => new Date())
    };
}
