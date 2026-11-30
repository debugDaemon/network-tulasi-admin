import type { H3Event } from "h3";

import { APIError } from "better-auth/api";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const { getSession } = vi.hoisted(() => ({
    getSession: vi.fn()
}));

vi.mock("~~/lib/auth", () => ({
    auth: { api: { getSession } }
}));

const setResponseHeader = vi.fn();
const appendResponseHeader = vi.fn();

vi.stubGlobal("setResponseHeader", setResponseHeader);
vi.stubGlobal("appendResponseHeader", appendResponseHeader);
vi.stubGlobal("createError", (options: { statusMessage: string; message?: string }) =>
    Object.assign(new Error(options.message ?? options.statusMessage), options));

const { getAuthSession, requireAuthSession } = await import("../../server/utils/auth-session");

const session = { user: { name: "Session fixture" }, session: { token: "fixture" } };

function requestEvent(cookie = "better-auth.session_token=fixture") {
    return { headers: new Headers({ cookie }) } as unknown as H3Event;
}

beforeEach(() => {
    vi.clearAllMocks();
    getSession.mockResolvedValue({ headers: new Headers(), response: session });
});

afterAll(() => vi.unstubAllGlobals());

describe("server auth session", () => {
    it("asks Better Auth once per request and forwards its renewed cookie", async () => {
        const event = requestEvent();
        const renewed = "better-auth.session_token=renewed; Path=/; HttpOnly; SameSite=Lax";
        getSession.mockResolvedValueOnce({ headers: new Headers([["set-cookie", renewed]]), response: session });

        const results = await Promise.all([getAuthSession(event), getAuthSession(event), requireAuthSession(event)]);

        expect(results).toEqual([session, session, session]);
        expect(getSession).toHaveBeenCalledTimes(1);
        expect(getSession).toHaveBeenCalledWith({ headers: event.headers, returnHeaders: true });
        expect(setResponseHeader).toHaveBeenCalledWith(event, "cache-control", "private, no-store");
        expect(appendResponseHeader).toHaveBeenCalledTimes(1);
        expect(appendResponseHeader).toHaveBeenCalledWith(event, "set-cookie", renewed);

        await getAuthSession(requestEvent("better-auth.session_token=another-visitor"));
        expect(getSession).toHaveBeenCalledTimes(2);
    });

    it("rejects guests and sessions deleted mid-renewal with 401", async () => {
        getSession.mockResolvedValueOnce({ headers: new Headers(), response: null });
        await expect(requireAuthSession(requestEvent(""))).rejects.toMatchObject({ statusCode: 401 });

        const deleted = requestEvent();
        getSession.mockRejectedValueOnce(new APIError("UNAUTHORIZED", { message: "Failed to get session" }));
        await expect(getAuthSession(deleted)).resolves.toBeNull();
        await expect(requireAuthSession(deleted)).rejects.toMatchObject({ statusCode: 401 });
    });

    it("fails closed with a sanitized 503 when Better Auth is unavailable", async () => {
        const cause = new Error("private database details");
        getSession.mockRejectedValueOnce(cause);

        const failure = await getAuthSession(requestEvent()).catch((error: unknown) => error);

        expect(failure).toMatchObject({
            statusCode: 503,
            statusMessage: "Session verification unavailable",
            message: "We could not verify your session. Please reload the page to try again.",
            cause
        });
    });
});
