import { csrfFetch } from "@csrf-armor/nuxt/client";
import { createAuthClient } from "better-auth/vue";

export const useAuthStore = defineStore("auth", () => {
    const toast = useToast();
    const csrfConfig = useRuntimeConfig().public.csrfArmor;

    // True from the click until the browser leaves for GitHub, or until the attempt fails.
    const loading = ref(false);

    // Created on first use so nothing is instantiated during SSR; login only runs from the browser.
    let client: ReturnType<typeof createAuthClient> | undefined;

    function getClient() {
        client ??= createAuthClient({
            fetchOptions: {
                // The CSRF middleware rejects any non-GET request that lacks the x-csrf-token header.
                customFetchImpl: (input, init) => csrfFetch(input, init, csrfConfig)
            }
        });
        return client;
    }

    function notifyFailure(failure?: { status?: number; message?: string }) {
        const { title, description, tone, icon } = describeRequestError(failure);
        toast.add({ title, description, icon, color: tone });
    }

    // On success the client only sets window.location, so the promise resolves while the browser is still
    // navigating to GitHub. `loading` is therefore cleared on failure only, never on success.
    async function login() {
        if (loading.value) {
            return;
        }

        loading.value = true;

        try {
            const { error } = await getClient().signIn.social({
                provider: "github",
                callbackURL: "/home",
                errorCallbackURL: "/error"
            });

            if (error) {
                loading.value = false;
                notifyFailure(error);
            }
        } catch {
            loading.value = false;
            notifyFailure();
        }
    }

    // Navigating back from GitHub can restore the page from the bfcache with the spinner still on.
    if (import.meta.client) {
        window.addEventListener("pageshow", (event) => {
            if (event.persisted) {
                loading.value = false;
            }
        });
    }

    return { loading, login };
});

if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(useAuthStore, import.meta.hot));
}
