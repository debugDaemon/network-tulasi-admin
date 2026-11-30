import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { execFileSync } from "node:child_process";
import { expect, it } from "vitest";

import { verification } from "../../lib/db/schema";

it("preserves millisecond dates and refreshes only updatedAt on a Drizzle update", async () => {
    const ddl = execFileSync("pnpm", [
        "exec",
        "drizzle-kit",
        "export",
        "--dialect=turso",
        "--schema=./lib/db/schema/index.ts"
    ], { encoding: "utf8" });
    const client = createClient({ url: ":memory:" });
    try {
        await client.executeMultiple(ddl);
        const db = drizzle({ client });
        const expiresAt = new Date("2030-01-02T03:04:05.678Z");
        const beforeInsert = Date.now();
        await client.execute({
            sql: "INSERT INTO verification (identifier, value, expires_at) VALUES (?, ?, ?)",
            args: ["test", "initial", expiresAt.getTime()]
        });
        const [inserted] = await db.select().from(verification);
        expect(inserted!.expiresAt).toEqual(expiresAt);
        expect(inserted!.createdAt.getTime()).toBeGreaterThanOrEqual(beforeInsert);
        expect(inserted!.updatedAt).toEqual(inserted!.createdAt);

        await client.execute("UPDATE verification SET updated_at = 0");
        const nextExpiry = new Date(expiresAt.getTime() + 1);
        const [updated] = await db.update(verification).set({ expiresAt: nextExpiry }).returning();
        expect(updated!.createdAt).toEqual(inserted!.createdAt);
        expect(updated!.updatedAt.getTime()).toBeGreaterThanOrEqual(beforeInsert);
        const raw = await client.execute("SELECT expires_at FROM verification");
        expect(raw.rows[0]!.expires_at).toBe(nextExpiry.getTime());
    } finally {
        client.close();
    }
});
