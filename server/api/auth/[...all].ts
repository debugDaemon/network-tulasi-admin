import { auth } from "~~/lib/auth";

// Catch-all route for /api/auth/*: hands every request (sign-in, OAuth callback, session, sign-out) to Better Auth.
export default defineEventHandler((event) => {
    return auth.handler(toWebRequest(event));
});
