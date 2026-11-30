import { csrfFetch } from "@csrf-armor/nuxt/client";
import { createAuthClient } from "better-auth/vue";
import { appendResponseHeader, getRequestIP } from "h3";

// The user fields the UI needs, copied from Better Auth's session response
export type AuthUser = {
    name: string;
    email: string;
    image?: string | null;
};

// Better Auth's own cookies (session token, cached session, "don't remember me"), with or without the HTTPS prefix.
const betterAuthCookie = /^(?:__Secure-)?better-auth\./;

// Pinia store for sign-in state. Use it anywhere with `const authStore = useAuthStore()` (auto-imported).
// Written as a "setup store": refs become state, computeds become getters, functions become actions.
export const useAuthStore = defineStore("auth", () => {
    const toast = useToast();
    // Kept so logout can navigate after an await, when the Nuxt context is no longer implicit
    const nuxtApp = useNuxtApp();
    // CSRF settings from the @csrf-armor/nuxt module, needed by csrfFetch below
    const csrfConfig = useRuntimeConfig().public.csrfArmor;
    // The incoming HTTP request during server rendering; undefined in the browser
    const requestEvent = useRequestEvent();
    // The visitor's cookies during server rendering (the browser sends its own cookies, so this is empty there)
    const requestHeaders = useRequestHeaders(["cookie"]);

    // True from the click until the browser leaves for GitHub, or until the attempt fails.
    const loading = ref(false);
    // True while the log out request and the redirect to the landing page are in progress.
    const loggingOut = ref(false);

    // The signed-in user, or null when logged out. Resolved during SSR by the auth-session plugin.
    const user = ref<AuthUser | null>(null);
    const loggedIn = computed(() => user.value !== null);

    // Created on first use so nothing is instantiated during SSR; login and logout only run from the browser.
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

    // Show a toast explaining why sign-in could not start or log out failed (messages come from utils/authErrors.ts).
    function notifyFailure(failure?: { status?: number; message?: string }, action: "sign-in" | "sign-out" = "sign-in") {
        const { title, description, tone, icon } = describeRequestError(failure, action);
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

    // Better Auth deletes the session row and clears the session cookie, then the app returns to the landing page.
    // If the request fails the session may still be valid, so the user stays signed in and a toast explains why.
    async function logout() {
        if (loggingOut.value) {
            return;
        }

        loggingOut.value = true;

        try {
            const { error } = await getClient().signOut();

            if (error) {
                notifyFailure(error, "sign-out");
                return;
            }

            user.value = null;
            await nuxtApp.runWithContext(() => navigateTo("/"));
        } catch {
            notifyFailure(undefined, "sign-out");
        } finally {
            loggingOut.value = false;
        }
    }

    // During SSR the request's cookie is forwarded and any refreshed Better Auth cookie is passed on to the browser,
    // so the session keeps sliding without a client round trip. Any failure is treated as logged out.
    async function fetchSession() {
        // Better Auth rate-limits per client IP; without it, every SSR lookup in production would share one bucket.
        const clientIP = import.meta.server && requestEvent
            ? getRequestIP(requestEvent, { xForwardedFor: true })
            : undefined;

        try {
            const response = await $fetch.raw<{ user: AuthUser } | null>("/api/auth/get-session", {
                headers: clientIP ? { ...requestHeaders, "x-forwarded-for": clientIP } : requestHeaders
            });

            if (import.meta.server && requestEvent) {
                for (const cookie of response.headers.getSetCookie()) {
                    if (betterAuthCookie.test(cookie)) {
                        appendResponseHeader(requestEvent, "set-cookie", cookie);
                    }
                }
            }

            // No session means a null body; keep only the fields AuthUser needs.
            const sessionUser = response._data?.user;
            user.value = sessionUser
                ? { name: sessionUser.name, email: sessionUser.email, image: sessionUser.image }
                : null;
        } catch {
            user.value = null;
        }
    }

    // Everything returned here is public on the store, e.g. `authStore.user`.
    return { loading, loggingOut, user, loggedIn, login, logout, fetchSession };
});

// Dev only: lets Vite hot-reload this store without a full page refresh.
if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(useAuthStore, import.meta.hot));
}
