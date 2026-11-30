import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

import db from "./db/index";
import * as schema from "./db/schema";
import env from "./env";

// Central Better Auth instance: Drizzle-backed storage with GitHub as the only sign-in method.
export const auth = betterAuth({
    database: drizzleAdapter(db, {
        // Turso/libSQL is SQLite-compatible
        provider: "sqlite",
        // drizzle 1.0 rc exposes no db._.fullSchema, so the adapter cannot discover the tables itself
        schema
    }),
    // Let the database assign ids (autoincrement integers) instead of Better Auth generating string ids.
    advanced: {
        database: {
            generateId: false
        }
    },
    onAPIError: {
        // Failures that carry no errorCallbackURL (e.g. an expired OAuth state) would otherwise land on Better Auth's built-in page.
        errorURL: "/error"
    },
    // GitHub OAuth app credentials, validated in env.ts
    socialProviders: {
        github: {
            clientId: env.AUTH_GITHUB_CLIENT_ID,
            clientSecret: env.AUTH_GITHUB_CLIENT_SECRET
        }
    }
});
