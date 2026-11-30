// Route middleware for pages that need a signed-in user; opt in with `definePageMeta({ middleware: "auth" })`.
// Guests are sent to the landing page. The user is already resolved during SSR by plugins/auth-session.ts.
export default defineNuxtRouteMiddleware(async () => {
    const authStore = useAuthStore();
    const nuxtApp = useNuxtApp();

    // Recheck later protected navigations, but reuse the server result during hydration.
    if (import.meta.client && !nuxtApp.isHydrating) {
        await authStore.fetchSession();
    }

    if (!authStore.loggedIn) {
        return navigateTo("/");
    }
});
