import env from "~~/lib/env";
import { drizzle } from "drizzle-orm/libsql";

// Shared Drizzle client connected to Turso (libSQL); any libsql connection option can be set here.
const db = drizzle({
    connection: {
        url: env.TURSO_DATABASE_URL,
        authToken: env.TURSO_AUTH_TOKEN
    }
});

export default db;
