/* eslint-disable node/no-process-env */
import type { z, ZodObject, ZodRawShape } from "zod";

/**
 * Parses `buildEnv` against `EnvSchema` once and returns the typed result. On failure it throws a short error
 * listing the offending variable names (no stack trace) so missing .env values are easy to spot.
 */
export default function tryParseEnv<T extends ZodRawShape>(
    EnvSchema: ZodObject<T>,
    buildEnv: Record<string, string | undefined> = process.env
): z.infer<ZodObject<T>> {
    const result = EnvSchema.safeParse(buildEnv);
    if (result.success) {
        return result.data;
    }

    // Build a one-name-per-line list of the invalid or missing variables, each listed once
    const names = new Set(result.error.issues.map(issue => String(issue.path[0])));
    let message = "Missing required values in .env:\n";
    names.forEach((name) => {
        message += `${name}\n`;
    });
    const e = new Error(message);
    // Drop the stack so only the message shows in the console
    e.stack = "";
    throw e;
}
