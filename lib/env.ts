import { z } from "zod";

import tryParseEnv from "./tryParseEnv";

const EnvSchema = z.object({
    // Define your environment variables schema here
    NODE_ENV: z.enum(["development", "production", "test"])
    // DATABASE_URL: z.string().url()
});

export type Env = z.infer<typeof EnvSchema>;

tryParseEnv(EnvSchema);

// eslint-disable-next-line node/no-process-env
export default EnvSchema.parse(process.env);
