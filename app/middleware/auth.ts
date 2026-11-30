// Route middleware for pages that need a signed-in user; opt in with `definePageMeta({ middleware: "auth" })`.
// Guests are sent to the landing page. The user is already resolved during SSR by plugins/auth-session.ts.
export default defineNuxtRouteMiddleware(() => {
    if (!useAuthStore().loggedIn) {
        return navigateTo("/");
    }
});
