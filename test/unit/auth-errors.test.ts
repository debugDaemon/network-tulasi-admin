import { describe, expect, it } from "vitest";

import { describeAuthError, describeRequestError, fallbackAuthError } from "../../app/utils/authErrors";

describe("describeAuthError", () => {
    it("explains a declined GitHub authorization as a warning", () => {
        const message = describeAuthError("access_denied");
        expect(message.tone).toBe("warning");
        expect(message.title).toBe("Sign-in cancelled");
    });

    it("maps every state failure to the same session-expired message", () => {
        expect(describeAuthError("state_mismatch")).toBe(describeAuthError("state_not_found"));
        expect(describeAuthError("state_mismatch").title).toBe("Sign-in session expired");
    });

    it("falls back to a generic message for missing, unknown and prototype codes", () => {
        expect(describeAuthError()).toBe(fallbackAuthError);
        expect(describeAuthError("made_up_code")).toBe(fallbackAuthError);
        expect(describeAuthError("constructor")).toBe(fallbackAuthError);
    });
});

describe("describeRequestError", () => {
    it.each([
        [403, "Refresh the page"],
        [429, "Too many sign-in attempts"],
        [500, "server hit a problem"],
        [503, "server hit a problem"]
    ])("describes HTTP %i", (status, text) => {
        expect(describeRequestError({ status, message: "raw server text" }).description).toContain(text);
    });

    it("keeps the server message for other client errors", () => {
        expect(describeRequestError({ status: 400, message: "Provider not found" }).description).toBe("Provider not found");
    });

    it("reports an unreachable server when the request never got a response", () => {
        expect(describeRequestError().description).toContain("could not reach the server");
    });

    it("words a failed log out request as a log out failure", () => {
        const message = describeRequestError({ status: 429 }, "sign-out");
        expect(message.title).toBe("Log out failed");
        expect(message.description).toContain("Too many log out attempts");
        expect(describeRequestError({ status: 500 }).title).toBe("GitHub sign-in failed");
    });
});
