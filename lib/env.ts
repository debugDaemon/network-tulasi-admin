import { z } from "zod";

import tryParseEnv from "./tryParseEnv";

// Shape of every environment variable the app requires.
const EnvSchema = z.object({
    // Runtime mode
    NODE_ENV: z.enum(["development", "production", "test"]),
    // Turso (libSQL) connection
    TURSO_DATABASE_URL: z.url(),
    TURSO_AUTH_TOKEN: z.string(),
    // Better Auth signing secret and public base URL
    BETTER_AUTH_SECRET: z.string(),
    BETTER_AUTH_URL: z.url(),
    // GitHub OAuth app credentials
    AUTH_GITHUB_CLIENT_ID: z.string(),
    AUTH_GITHUB_CLIENT_SECRET: z.string()
});

export type Env = z.infer<typeof EnvSchema>;

// Validated, typed environment used throughout the app. Parsed once at startup; a failure throws a readable
// list of the missing variables.
export default tryParseEnv(EnvSchema);
