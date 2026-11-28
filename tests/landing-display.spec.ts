import type { Page } from "@playwright/test";

import { expect, test } from "@nuxt/test-utils/playwright";

// The first request to a fresh Nuxt dev server includes Vite compilation.
test.describe.configure({ timeout: 90000 });

test.use({
    channel: "chromium",
    nuxt: { dev: true, serverStartTimeout: 120000, setupTimeout: 180000 }
});

type FullscreenMode = "supported" | "rejected" | "unsupported" | "delayed" | "foreign" | "exit-rejected";

async function mockFullscreen(page: Page, mode: FullscreenMode = "supported") {
    await page.addInitScript((mode) => {
        let activeElement: Element | null = null;
        let foreignActive = mode === "foreign";
        let requests = 0;
        let exits = 0;
        const sync = () => document.dispatchEvent(new Event("fullscreenchange"));
        Object.defineProperty(document, "fullscreenEnabled", { get: () => mode !== "unsupported" });
        Object.defineProperty(document, "fullscreenElement", {
            get: () => foreignActive ? document.documentElement : activeElement
        });
        Object.defineProperty(Element.prototype, "requestFullscreen", {
            value: mode === "unsupported"
                ? undefined
                : () => {
                        requests++;
                        document.documentElement.dataset.fullscreenRequests = String(requests);
                        document.documentElement.dataset.fullscreenActivation = String(navigator.userActivation.isActive);
                        if (mode === "rejected") {
                            return Promise.reject(new TypeError("Fullscreen denied by fixture"));
                        }
                        return new Promise<void>((resolve) => {
                            const enter = () => {
                                activeElement = document.documentElement;
                                sync();
                                resolve();
                            };
                            if (mode === "delayed") {
                                document.addEventListener("test-resolve-fullscreen", enter, { once: true });
                            } else {
                                enter();
                            }
                        });
                    }
        });
        Object.defineProperty(document, "exitFullscreen", {
            value: () => {
                exits++;
                document.documentElement.dataset.fullscreenExits = String(exits);
                if (mode === "exit-rejected") {
                    return Promise.reject(new TypeError("Exit denied by fixture"));
                }
                foreignActive = false;
                activeElement = null;
                sync();
                return Promise.resolve();
            }
        });
        document.addEventListener("test-exit-fullscreen", () => {
            foreignActive = false;
            activeElement = null;
            sync();
        });
    }, mode);
}

test.beforeEach(async ({ page }) => {
    await page.route("https://tulasi.network/**", route => route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Preview fixture</title><p>Preview</p>"
    }));
});

test("server-rendered entry contains preferences, not landing content or preview requests", async ({ page, goto, browser }) => {
    let previewRequests = 0;
    page.on("request", (request) => {
        if (request.url().startsWith("https://tulasi.network")) {
            previewRequests++;
        }
    });
    await goto("/", { waitUntil: "hydration" });
    await expect(page.getByRole("dialog", { name: "Privacy & preferences" })).toBeVisible();
    expect(previewRequests).toBe(0);
    await expect(page.locator("header, main, footer, iframe")).toHaveCount(0);

    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
        const serverPage = await context.newPage();
        await serverPage.goto(page.url());
        await expect(serverPage.getByRole("dialog", { name: "Privacy & preferences" })).toBeVisible();
        await expect(serverPage.locator("header, main, footer, iframe")).toHaveCount(0);
        await expect(serverPage.getByText("JavaScript is required to enter the portal.")).toBeVisible();
    } finally {
        await context.close();
    }
});

test("landing and preview mount only after a delayed fullscreen request completes", async ({ page, goto }) => {
    await mockFullscreen(page, "delayed");
    let previewRequests = 0;
    page.on("request", (request) => {
        if (request.url().startsWith("https://tulasi.network")) {
            previewRequests++;
        }
    });
    await goto("/", { waitUntil: "hydration" });
    await page.getByRole("dialog").getByRole("button", { name: "Accept & Continue", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("button", { name: "Accept & Continue", exact: true })).toBeDisabled();
    await expect(page.getByRole("dialog").getByRole("button", { name: "Close preferences" })).toBeDisabled();
    await expect(page.locator("main, iframe")).toHaveCount(0);
    expect(previewRequests).toBe(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.evaluate(() => document.dispatchEvent(new Event("test-resolve-fullscreen")));
    await expect(page.getByRole("dialog")).not.toBeVisible();
    await expect(page.locator("[data-home-hero]")).toBeVisible();
    await expect(page.frameLocator("iframe").locator("body")).toHaveText("Preview");
    expect(previewRequests).toBe(1);
});

test("welcome is accessible, prechecked and does not request fullscreen until Continue", async ({ page, goto, context }) => {
    await mockFullscreen(page);
    await goto("/", { waitUntil: "hydration" });
    const dialog = page.getByRole("dialog", { name: "Privacy & preferences" });
    const checkbox = dialog.getByRole("checkbox", { name: "Enter fullscreen" });
    await expect(dialog).toBeVisible();
    await expect(checkbox).toBeChecked();
    await expect(dialog.getByRole("button", { name: "Close preferences" })).toBeFocused();
    await expect(page.locator("html")).not.toHaveAttribute("data-fullscreen-requests");
    await expect(dialog.getByText("Save your choice for analytics and personalization when connected.")).toBeVisible();
    await expect(page.locator("main, header, footer, iframe")).toHaveCount(0);

    await page.keyboard.press("Tab");
    await expect(checkbox).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(dialog.getByRole("button", { name: "Reject optional & Continue" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(dialog.getByRole("button", { name: "Accept & Continue", exact: true })).toBeFocused();

    await context.addCookies([{ name: "test-auth-session", value: "fixture", url: page.url(), httpOnly: true }]);
    await dialog.getByRole("button", { name: "Accept & Continue", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-fullscreen-requests", "1");
    await expect(page.locator("html")).toHaveAttribute("data-fullscreen-activation", "true");
    await expect(page.getByRole("button", { name: "Exit fullscreen", exact: true })).toBeVisible();
    await expect(page.locator("[data-home-hero]")).toBeVisible();
    expect((await context.cookies()).some(cookie => cookie.name === "test-auth-session")).toBe(true);
    expect(await page.evaluate(() => sessionStorage.getItem("tulasi:landing-welcome:v1"))).toBe("dismissed");
    expect(await page.evaluate(() => sessionStorage.getItem("tulasi:optional-storage-choice:v1"))).toBe("accepted");
});

for (const choice of ["accepted", "rejected"] as const) {
    for (const fullscreen of [true, false]) {
        test(`${choice} saves independently of fullscreen (${fullscreen}) and can be updated`, async ({ page, goto }) => {
            if (choice === "rejected" && !fullscreen) {
                await page.setViewportSize({ width: 390, height: 667 });
            }
            await mockFullscreen(page);
            await goto("/", { waitUntil: "hydration" });
            const dialog = page.getByRole("dialog");
            await expect(dialog.getByRole("button", { name: "Accept & Continue", exact: true })).toBeInViewport();
            await expect(dialog.getByRole("button", { name: "Reject optional & Continue", exact: true })).toBeInViewport();
            await dialog.getByRole("checkbox", { name: "Enter fullscreen" }).setChecked(fullscreen);
            await dialog.getByRole("button", {
                name: choice === "accepted" ? "Accept & Continue" : "Reject optional & Continue",
                exact: true
            }).click();
            expect(await page.evaluate(() => sessionStorage.getItem("tulasi:optional-storage-choice:v1"))).toBe(choice);
            if (fullscreen) {
                await expect(page.locator("html")).toHaveAttribute("data-fullscreen-requests", "1");
                await page.getByRole("button", { name: "Exit fullscreen", exact: true }).click();
            } else {
                await expect(page.locator("html")).not.toHaveAttribute("data-fullscreen-requests");
            }
            await page.reload({ waitUntil: "networkidle" });
            await page.getByRole("button", { name: "Privacy preferences", exact: true }).click();
            await expect(dialog.getByRole("status")).toContainText(
                choice === "accepted" ? "Accept optional storage" : "Reject optional storage"
            );
            await dialog.getByRole("checkbox").uncheck();
            await dialog.getByRole("button", {
                name: choice === "accepted" ? "Reject optional & Continue" : "Accept & Continue",
                exact: true
            }).click();
            expect(await page.evaluate(() => sessionStorage.getItem("tulasi:optional-storage-choice:v1")))
                .toBe(choice === "accepted" ? "rejected" : "accepted");
        });
    }
}

test("unchecked Continue preserves normal browsing and supports a later toggle", async ({ page, goto }) => {
    await mockFullscreen(page);
    await goto("/", { waitUntil: "hydration" });
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("checkbox", { name: "Enter fullscreen" }).uncheck();
    await dialog.getByRole("button", { name: "Accept & Continue", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.locator("html")).not.toHaveAttribute("data-fullscreen-requests");
    expect(await page.evaluate(() => sessionStorage.getItem("tulasi:optional-storage-choice:v1"))).toBe("accepted");

    await page.getByRole("button", { name: "Enter fullscreen", exact: true }).click();
    await expect(page.getByRole("button", { name: "Exit fullscreen", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Exit fullscreen", exact: true }).click();
    await expect(page.getByRole("button", { name: "Enter fullscreen", exact: true })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-fullscreen-exits", "1");
});

test("blocked privacy persistence reports the failure and retains the choice in memory", async ({ page, goto }) => {
    await mockFullscreen(page);
    await page.addInitScript(() => {
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
            if (this === sessionStorage && key === "tulasi:optional-storage-choice:v1") {
                throw new DOMException("Storage blocked by fixture", "SecurityError");
            }
            return original.call(this, key, value);
        };
    });
    await goto("/about", { waitUntil: "hydration" });
    await page.locator("header a[href='/']").click();
    await page.getByRole("dialog").getByRole("checkbox").uncheck();
    await page.getByRole("button", { name: "Reject optional & Continue", exact: true }).click();
    await expect(page.getByText("Privacy preference could not be saved", { exact: true })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("heading", { name: "About Page" })).toBeVisible();
    await page.locator("header a[href='/']").click();
    await page.getByRole("button", { name: "Privacy preferences", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("status")).toContainText("Reject optional storage");
});

test("invalid privacy storage is reported and is not treated as acceptance", async ({ page, goto }) => {
    await mockFullscreen(page);
    await page.addInitScript(() => {
        sessionStorage.setItem("tulasi:optional-storage-choice:v1", "invalid");
    });
    await goto("/", { waitUntil: "hydration" });
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("dialog").getByRole("status")).toHaveCount(0);
    await page.getByRole("button", { name: "Close preferences", exact: true }).click();
    await expect(page.getByText("Privacy preference could not be read", { exact: true })).toBeVisible();
});

for (const action of ["Close preferences", "Escape"]) {
    test(`${action} dismisses without fullscreen and the welcome stays dismissed on reload`, async ({ page, goto }) => {
        await mockFullscreen(page);
        await goto("/", { waitUntil: "hydration" });
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeVisible();
        if (action === "Escape") {
            await page.keyboard.press("Escape");
        } else {
            await dialog.getByRole("button", { name: action }).click();
        }
        await expect(dialog).not.toBeVisible();
        await expect(page.locator("html")).not.toHaveAttribute("data-fullscreen-requests");
        expect(await page.evaluate(() => sessionStorage.getItem("tulasi:optional-storage-choice:v1"))).toBe("rejected");
        await page.reload({ waitUntil: "networkidle" });
        await expect(page.getByRole("button", { name: "Enter fullscreen", exact: true })).toBeVisible();
        await expect(dialog).not.toBeVisible();
        await expect(page.locator("html")).not.toHaveAttribute("data-fullscreen-requests");
    });
}

test("closing reopened preferences replaces acceptance with rejection without changing fullscreen", async ({ page, goto }) => {
    await mockFullscreen(page);
    await goto("/", { waitUntil: "hydration" });
    await page.getByRole("dialog").getByRole("button", { name: "Accept & Continue", exact: true }).click();
    await page.getByRole("button", { name: "Privacy preferences", exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).not.toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem("tulasi:optional-storage-choice:v1"))).toBe("rejected");
    await expect(page.getByRole("button", { name: "Exit fullscreen", exact: true })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-fullscreen-requests", "1");
});

test("a fresh tab session shows the welcome again", async ({ page, goto }) => {
    await mockFullscreen(page);
    await page.addInitScript(() => sessionStorage.removeItem("tulasi:landing-welcome:v1"));
    await goto("/", { waitUntil: "hydration" });
    await expect(page.getByRole("dialog")).toBeVisible();
});

test("unsupported fullscreen is explained and does not block Continue", async ({ page, goto }) => {
    await mockFullscreen(page, "unsupported");
    await goto("/", { waitUntil: "hydration" });
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("checkbox")).toBeDisabled();
    await expect(dialog.getByText("Fullscreen is unavailable in this browser. You can continue normally.")).toBeVisible();
    await dialog.getByRole("button", { name: "Accept & Continue", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole("button", { name: "Enter fullscreen", exact: true })).toBeDisabled();
    await expect(page.locator("html")).not.toHaveAttribute("data-fullscreen-requests");
});

test("rejected requests notify once, dismiss the dialog and do not retry", async ({ page, goto }) => {
    await mockFullscreen(page, "rejected");
    await goto("/", { waitUntil: "hydration" });
    await page.getByRole("dialog").getByRole("button", { name: "Accept & Continue", exact: true }).click();
    await expect(page.getByRole("dialog")).not.toBeVisible();
    await expect(page.getByText("Fullscreen could not be changed", { exact: true })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Enter fullscreen", exact: true })).toBeEnabled();
    await expect(page.locator("html")).toHaveAttribute("data-fullscreen-requests", "1");
});

test("native fullscreen exit updates the toggle without reentering", async ({ page, goto }) => {
    await mockFullscreen(page);
    await goto("/", { waitUntil: "hydration" });
    await page.getByRole("dialog").getByRole("button", { name: "Accept & Continue", exact: true }).click();
    await expect(page.getByRole("button", { name: "Exit fullscreen", exact: true })).toBeVisible();
    await page.evaluate(() => document.dispatchEvent(new Event("test-exit-fullscreen")));
    await expect(page.getByRole("button", { name: "Enter fullscreen", exact: true })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-fullscreen-requests", "1");
});

test("failed exit remains visible and can be retried", async ({ page, goto }) => {
    await mockFullscreen(page, "exit-rejected");
    await goto("/", { waitUntil: "hydration" });
    await page.getByRole("dialog").getByRole("button", { name: "Accept & Continue", exact: true }).click();
    await page.getByRole("button", { name: "Exit fullscreen", exact: true }).click();
    await expect(page.getByText("Fullscreen could not be changed", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Exit fullscreen", exact: true })).toBeEnabled();
});

for (const mode of ["supported", "delayed", "foreign"] as const) {
    test(`navigation cleans up only owned fullscreen (${mode}) and preserves dismissal`, async ({ page, goto }) => {
        await mockFullscreen(page, mode);
        await goto("/about", { waitUntil: "hydration" });
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await page.locator("header a[href='/']").click();
        await page.getByRole("dialog").getByRole("button", { name: "Accept & Continue", exact: true }).click();
        if (mode === "delayed") {
            await expect(page.getByRole("dialog").getByRole("button", { name: "Accept & Continue", exact: true })).toBeDisabled();
            await expect(page.locator("main, iframe")).toHaveCount(0);
        } else {
            await expect(page.getByRole("button", { name: "Exit fullscreen", exact: true })).toBeVisible();
        }
        await page.goBack();
        await expect(page.getByRole("heading", { name: "About Page" })).toBeVisible();
        if (mode === "delayed") {
            await page.evaluate(() => document.dispatchEvent(new Event("test-resolve-fullscreen")));
        }
        if (mode === "foreign") {
            await expect(page.locator("html")).not.toHaveAttribute("data-fullscreen-exits");
            expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(true);
        } else {
            await expect(page.locator("html")).toHaveAttribute("data-fullscreen-exits", "1");
            expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
        }
        await page.locator("header a[href='/']").click();
        if (mode === "delayed") {
            await expect(page.getByRole("dialog")).toBeVisible();
            await page.getByRole("dialog").getByRole("button", { name: "Close preferences" }).click();
        }
        await expect(page.getByRole("button", { name: mode === "foreign" ? "Exit fullscreen" : "Enter fullscreen", exact: true })).toBeVisible();
        await expect(page.getByRole("dialog")).not.toBeVisible();
    });
}

for (const failure of ["read", "write"]) {
    test(`blocked sessionStorage ${failure} notifies and uses in-memory dismissal`, async ({ page, goto }) => {
        await mockFullscreen(page);
        await page.addInitScript((failure) => {
            const method = failure === "read" ? "getItem" : "setItem";
            const original = Storage.prototype[method];
            Storage.prototype[method] = function (...args: Parameters<typeof original>) {
                if (this === sessionStorage && args[0] === "tulasi:landing-welcome:v1") {
                    throw new DOMException("Storage blocked by fixture", "SecurityError");
                }
                return original.apply(this, args);
            };
        }, failure);
        await goto("/about", { waitUntil: "hydration" });
        await page.locator("header a[href='/']").click();
        await page.getByRole("dialog").getByRole("button", { name: "Close preferences" }).click();
        await expect(page.getByText("Display preferences cannot be saved", { exact: true })).toBeVisible();
        await page.goBack();
        await expect(page.getByRole("heading", { name: "About Page" })).toBeVisible();
        await page.locator("header a[href='/']").click();
        await expect(page.getByRole("button", { name: "Enter fullscreen", exact: true })).toBeVisible();
        await expect(page.getByRole("dialog")).not.toBeVisible();
    });
}

test("real browser fullscreen enters from Continue, retains the page and exits from the toggle", async ({ page, goto }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await goto("/", { waitUntil: "hydration" });
    await expect(page.locator("iframe")).toHaveCount(0);
    await page.evaluate(() => {
        new MutationObserver(() => {
            if (document.querySelector("[data-home-hero]")) {
                document.documentElement.dataset.landingEnteredFullscreen = String(
                    document.fullscreenElement === document.documentElement
                );
            }
        }).observe(document.body, { childList: true, subtree: true });
    });
    await page.getByRole("dialog").getByRole("button", { name: "Accept & Continue", exact: true }).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(true);
    await expect(page.getByRole("dialog")).not.toBeVisible();
    await expect(page.locator("header")).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();
    await expect(page.locator("iframe")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-landing-entered-fullscreen", "true");
    await page.getByRole("button", { name: "Exit fullscreen", exact: true }).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
    expect(errors).toEqual([]);
});
