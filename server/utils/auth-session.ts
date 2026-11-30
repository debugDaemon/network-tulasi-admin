import type { H3Event } from "h3";

import { auth } from "~~/lib/auth";
import { isAPIError } from "better-auth/api";

export type AuthSession = typeof auth.$Infer.Session;

// Keyed by the request itself, so a lookup can never be reused for another visitor.
const sessions = new WeakMap<H3Event, Promise<AuthSession | null>>();

// The request's Better Auth session, or null for guests and expired or revoked sessions. Server utils are
// auto-imported, so any handler can call this; SSR reaches it through server/middleware/auth-session.ts.
// The first call per request asks Better Auth in-process (no HTTP round trip); later calls reuse that answer.
export function getAuthSession(event: H3Event): Promise<AuthSession | null> {
    let session = sessions.get(event);

    if (!session) {
        session = lookupSession(event);
        sessions.set(event, session);
    }

    return session;
}

// For API handlers that need a signed-in user: `const { user } = await requireAuthSession(event)`.
export async function requireAuthSession(event: H3Event): Promise<AuthSession> {
    const session = await getAuthSession(event);

    if (!session) {
        throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
    }

    return session;
}

async function lookupSession(event: H3Event): Promise<AuthSession | null> {
    // The response now depends on the visitor's cookie, so no shared cache (CDN, proxy) may store it.
    setResponseHeader(event, "cache-control", "private, no-store");

    try {
        const { headers, response } = await auth.api.getSession({ headers: event.headers, returnHeaders: true });

        // Better Auth renews the cookie when it slides the session's expiry and clears it for an expired session.
        for (const cookie of headers.getSetCookie()) {
            appendResponseHeader(event, "set-cookie", cookie);
        }

        return response;
    } catch (error) {
        // The session was deleted (e.g. logged out in another tab) while Better Auth was renewing it.
        if (isAPIError(error) && error.statusCode === 401) {
            return null;
        }

        // An unavailable database is not a guest: fail closed without exposing the cause to the visitor.
        throw createError({
            statusCode: 503,
            statusMessage: "Session verification unavailable",
            message: "We could not verify your session. Please reload the page to try again.",
            cause: error
        });
    }
}
