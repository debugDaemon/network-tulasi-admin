// Resolves the session on the server so the first paint already shows the right navbar state;
// the store's user is then hydrated from the payload instead of being fetched again.
export default defineNuxtPlugin(async () => {
    const authStore = useAuthStore();
    await callOnce("auth-session", authStore.fetchSession);
});
