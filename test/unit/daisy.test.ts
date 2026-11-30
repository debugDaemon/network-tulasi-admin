import { describe, expect, it } from "vitest";

import { daisy } from "../../app/utils/daisy";

describe("daisy", () => {
    it("returns the same frozen ui object for the same classes", () => {
        const ui = daisy("btn btn-primary");

        expect(daisy("btn btn-primary")).toBe(ui);
        expect(daisy({ base: "btn btn-primary" })).toBe(ui);
        expect(daisy("btn btn-ghost")).not.toBe(ui);
        expect(Object.isFrozen(ui)).toBe(true);
        expect(ui.base?.()).toBe("daisy btn btn-primary");
    });

    it("evicts the least recently used entries instead of growing without limit", () => {
        const evicted = daisy("btn evict-me");
        const kept = daisy("btn keep-me");

        // Far more distinct entries than the cache holds, while keep-me stays recently used.
        for (let i = 0; i < 1000; i++) {
            daisy(`btn filler-${i}`);
            daisy("btn keep-me");
        }

        expect(daisy("btn keep-me")).toBe(kept);
        expect(daisy("btn evict-me")).not.toBe(evicted);
    });
});
