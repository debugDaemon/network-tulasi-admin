import { acceptHMRUpdate, createPinia, defineStore, setActivePinia } from "pinia";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

const { signOut } = vi.hoisted(() => ({
    signOut: vi.fn()
}));

vi.mock("better-auth/vue", () => ({
    createAuthClient: () => ({ signOut })
}));

const fetchSession = vi.fn();
const requestEvent = vi.fn();
const navigate = vi.fn();

vi.stubGlobal("defineStore", defineStore);
vi.stubGlobal("acceptHMRUpdate", acceptHMRUpdate);
vi.stubGlobal("ref", ref);
vi.stubGlobal("computed", computed);
vi.stubGlobal("createError", (options: { message: string }) => Object.assign(new Error(options.message), options));
vi.stubGlobal("useToast", () => ({ add: vi.fn() }));
vi.stubGlobal("useNuxtApp", () => ({ runWithContext: (callback: () => unknown) => callback() }));
vi.stubGlobal("useRuntimeConfig", () => ({ public: { csrfArmor: {} } }));
vi.stubGlobal("useRequestEvent", requestEvent);
vi.stubGlobal("navigateTo", navigate);
vi.stubGlobal("$fetch", fetchSession);

const { useAuthStore } = await import("../../app/stores/auth");

const user = { name: "Session fixture", email: "session@example.test", image: null };
const session = {
    user: { ...user, id: 123, emailVerified: true },
    session: { token: "must-not-be-serialized" }
};

beforeEach(() => {
    vi.clearAllMocks();
    setActivePinia(createPinia());
    requestEvent.mockReturnValue(undefined);
    fetchSession.mockResolvedValue(session);
    signOut.mockResolvedValue({ error: null });
});

afterAll(() => vi.unstubAllGlobals());

describe("auth session resolution", () => {
    it("deduplicates concurrent browser lookups and retains only the UI's user fields", async () => {
        const pending = Promise.withResolvers<typeof session>();
        fetchSession.mockReturnValueOnce(pending.promise);
        const store = useAuthStore();
        const first = store.fetchSession();
        const second = store.fetchSession();

        expect(fetchSession).toHaveBeenCalledTimes(1);
        expect(fetchSession).toHaveBeenCalledWith("/api/auth/get-session", { retry: 0, timeout: 10000 });
        pending.resolve(session);
        await Promise.all([first, second]);

        expect(store.user).toEqual(user);
        expect(JSON.stringify(store.$state)).not.toContain("must-not-be-serialized");
        expect(JSON.stringify(store.$state)).not.toContain("emailVerified");
    });

    it("reads each SSR request's own session without an HTTP lookup", async () => {
        const firstVisitor = vi.fn().mockResolvedValue(session);
        const secondVisitor = vi.fn().mockResolvedValue(null);
        requestEvent.mockReturnValueOnce({ context: { getAuthSession: firstVisitor } });
        const first = useAuthStore(createPinia());
        requestEvent.mockReturnValueOnce({ context: { getAuthSession: secondVisitor } });
        const second = useAuthStore(createPinia());

        await Promise.all([first.fetchSession(), second.fetchSession()]);

        expect(fetchSession).not.toHaveBeenCalled();
        expect(firstVisitor).toHaveBeenCalledTimes(1);
        expect(secondVisitor).toHaveBeenCalledTimes(1);
        expect(first.user).toEqual(user);
        expect(JSON.stringify(first.$state)).not.toContain("must-not-be-serialized");
        expect(second.user).toBeNull();
    });

    it("surfaces a sanitized failure without logging out and allows a later retry", async () => {
        const store = useAuthStore();
        store.user = user;
        fetchSession.mockRejectedValueOnce(new Error("private upstream details"));

        await expect(store.fetchSession()).rejects.toMatchObject({
            statusCode: 503,
            statusMessage: "Session verification unavailable",
            message: "We could not verify your session. Please reload the page to try again.",
            fatal: true
        });
        expect(store.user).toEqual(user);

        fetchSession.mockResolvedValueOnce(null);
        await store.fetchSession();
        expect(fetchSession).toHaveBeenCalledTimes(2);
        expect(store.user).toBeNull();
    });

    it("does not restore a session when an earlier lookup finishes after logout", async () => {
        const store = useAuthStore();
        store.user = user;
        const pending = Promise.withResolvers<typeof session>();
        fetchSession.mockReturnValueOnce(pending.promise);

        const refresh = store.fetchSession();
        await store.logout();
        expect(store.user).toBeNull();
        expect(navigate).toHaveBeenCalledWith("/");

        pending.resolve(session);
        await refresh;
        expect(store.user).toBeNull();
    });
});
