import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

import db from "./db/index";
import * as schema from "./db/schema";
import env from "./env";

export const auth = betterAuth({
    database: drizzleAdapter(db, {
        provider: "sqlite", // or "mysql", "pg"
        // drizzle 1.0 rc exposes no db._.fullSchema, so the adapter cannot discover the tables itself
        schema
    }),
    advanced: {
        database: {
            generateId: false
        }
    },
    onAPIError: {
        // Failures that carry no errorCallbackURL (e.g. an expired OAuth state) would otherwise land on Better Auth's built-in page.
        errorURL: "/error"
    },
    socialProviders: {
        github: {
            clientId: env.GITHUB_CLIENT_ID as string,
            clientSecret: env.GITHUB_CLIENT_SECRET as string
        }
    }
});
