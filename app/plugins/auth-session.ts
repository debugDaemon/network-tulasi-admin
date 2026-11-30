// During SSR the store reads the session straight from Better Auth (server/middleware/auth-session.ts).
// callOnce and Pinia hydrate both signed-in and anonymous results without a duplicate client request.
// This universal plugin also fetches once over HTTP if a page is ever rendered client-only.
export default defineNuxtPlugin(async () => {
    const authStore = useAuthStore();
    await callOnce("auth-session", authStore.fetchSession);
});
