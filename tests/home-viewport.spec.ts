import type { Page } from "@playwright/test";

import { expect, test } from "@nuxt/test-utils/playwright";

// The first request to a fresh Nuxt dev server includes Vite compilation.
test.describe.configure({ timeout: 90000 });

test.use({
    channel: "chromium",
    nuxt: { dev: true, serverStartTimeout: 120000, setupTimeout: 180000 }
});

async function expectViewportFit(page: Page) {
    const viewport = page.viewportSize()!;
    const shell = page.locator("[data-fit-viewport=true]");
    const hero = page.locator("[data-home-hero]");

    await expect(shell).toBeVisible();
    await expect(page.locator("main")).toHaveCount(1);
    await expect(hero.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("link", { name: "Login", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Authenticate", exact: true })).toBeVisible();

    await expect.poll(() => page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight
    }))).toEqual({ width: viewport.width, height: viewport.height });

    await expect.poll(async () => {
        const iframe = await page.getByTitle("Production Page").boundingBox();
        return Math.abs(iframe!.width - iframe!.height * 16 / 9);
    }).toBeLessThanOrEqual(1);

    const header = await page.locator("header").boundingBox();
    const footer = await page.locator("footer").boundingBox();
    const main = await page.locator("main").boundingBox();
    const heroBox = await hero.boundingBox();
    const preview = await page.getByTitle("Production Page").boundingBox();
    const content = await hero.locator("[data-slot=wrapper]").boundingBox();
    const stage = await page.locator("[data-preview-stage]").boundingBox();
    const panel = await page.locator("[data-preview-panel]").boundingBox();

    expect(panel!.x).toBeGreaterThanOrEqual(stage!.x - 1);
    expect(panel!.y).toBeGreaterThanOrEqual(stage!.y - 1);
    expect(panel!.x + panel!.width).toBeLessThanOrEqual(stage!.x + stage!.width + 1);
    expect(panel!.y + panel!.height).toBeLessThanOrEqual(stage!.y + stage!.height + 1);
    expect(Math.min(
        Math.abs(panel!.width - stage!.width),
        Math.abs(panel!.height - stage!.height)
    )).toBeLessThanOrEqual(1);

    const legend = page.locator("[data-preview-legend]");
    await expect(page.locator("[data-preview-panel]")).toHaveAttribute("data-status", "Live");
    await expect(legend.locator(".status.status-success")).toBeVisible();
    expect(await page.locator("[data-preview-panel]").evaluate(element => getComputedStyle(element).backgroundImage))
        .toMatch(/rgba\((74, 222, 128|22, 163, 74), 0\.3/);
    await expect(legend.getByText("Status: Live", { exact: true })).toBeVisible();
    await expect(legend.getByText("Users: 10", { exact: true })).toBeVisible();
    await expect(legend.getByText("url: tulasi.network", { exact: true })).toBeVisible();
    const labels = await legend.locator(":scope > span").all();
    const leftLabel = await labels[0]!.boundingBox();
    const urlLabel = await labels[1]!.boundingBox();
    const rightLabel = await labels[2]!.boundingBox();
    expect(leftLabel!.x + leftLabel!.width).toBeLessThanOrEqual(urlLabel!.x);
    expect(urlLabel!.x + urlLabel!.width).toBeLessThanOrEqual(rightLabel!.x);
    expect(Math.abs(urlLabel!.x + urlLabel!.width / 2 - panel!.x - panel!.width / 2)).toBeLessThanOrEqual(1);
    await expect(legend.locator("[data-preview-url]")).toHaveCSS("font-weight", "500");
    for (const label of [leftLabel!, urlLabel!, rightLabel!]) {
        expect(label.y).toBeGreaterThan(panel!.y);
        expect(label.y + label.height).toBeLessThanOrEqual(preview!.y);
        expect(label.y).toBeGreaterThanOrEqual(stage!.y);
        expect(label.x).toBeGreaterThanOrEqual(panel!.x);
        expect(label.x + label.width).toBeLessThanOrEqual(panel!.x + panel!.width);
    }
    expect(preview!.x).toBeGreaterThan(panel!.x);
    expect(preview!.y).toBeGreaterThan(panel!.y);
    expect(preview!.y + preview!.height).toBeLessThan(panel!.y + panel!.height);

    if (viewport.width < 1024) {
        expect(preview!.x + preview!.width).toBeLessThan(panel!.x + panel!.width);
        expect(preview!.y).toBeGreaterThanOrEqual(content!.y + content!.height);
    } else {
        for (const element of [page.locator("[data-preview-panel]"), page.locator("iframe")]) {
            await expect(element).toHaveCSS("border-top-right-radius", "0px");
            await expect(element).toHaveCSS("border-bottom-right-radius", "0px");
        }
        await expect(page.locator("[data-preview-panel]")).toHaveCSS("border-right-width", "0px");
        expect(Math.abs(preview!.x + preview!.width - viewport.width)).toBeLessThanOrEqual(1);
        expect(Math.abs(leftLabel!.x - preview!.x)).toBeLessThanOrEqual(1);
        expect(Math.abs(rightLabel!.x + rightLabel!.width - (viewport.width - 8))).toBeLessThanOrEqual(1);
        expect(preview!.x).toBeGreaterThanOrEqual(content!.x + content!.width);
        expect(Math.abs(panel!.x + panel!.width - viewport.width)).toBeLessThanOrEqual(1);
        const headerContainer = await page.locator("header [data-slot=container]").evaluate((element) => {
            const bounds = element.getBoundingClientRect();
            return bounds.x + Number.parseFloat(getComputedStyle(element).paddingLeft);
        });
        expect(Math.abs(content!.x - headerContainer)).toBeLessThanOrEqual(1);
    }

    expect(header!.y).toBe(0);
    expect(Math.abs(footer!.y + footer!.height - viewport.height)).toBeLessThanOrEqual(1);
    expect(main!.y).toBeGreaterThanOrEqual(header!.height);
    expect(main!.y + main!.height).toBeLessThanOrEqual(footer!.y);
    expect(Math.abs(heroBox!.height + 16 - main!.height)).toBeLessThanOrEqual(1);
    expect(preview!.width).toBeGreaterThan(0);
    expect(preview!.height).toBeGreaterThan(0);
    expect(preview!.y).toBeGreaterThanOrEqual(main!.y);
    expect(preview!.y + preview!.height).toBeLessThanOrEqual(main!.y + main!.height);

    for (const name of ["Login", "Authenticate"]) {
        const link = await page.getByRole("link", { name, exact: true }).boundingBox();
        expect(link!.y).toBeGreaterThanOrEqual(main!.y);
        expect(link!.y + link!.height).toBeLessThanOrEqual(main!.y + main!.height);
    }
}

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        sessionStorage.setItem("tulasi:landing-welcome:v1", "dismissed");
    });
    await page.route("https://tulasi.network/**", route => route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Preview fixture</title><p>Preview</p>"
    }));
});

test("home fills the viewport through desktop, fullscreen-like and small-screen resizes", async ({ page, goto }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await goto("/", { waitUntil: "hydration" });
    await expect(page.frameLocator("iframe").locator("body")).toHaveText("Preview");
    const originalIframe = await page.locator("iframe").elementHandle();
    let previewRequests = 0;
    page.on("request", (request) => {
        if (request.url().startsWith("https://tulasi.network")) {
            previewRequests++;
        }
    });

    for (const viewport of [
        { width: 1440, height: 900 },
        { width: 1920, height: 1080 },
        { width: 2560, height: 1080 },
        { width: 390, height: 844 },
        { width: 375, height: 667 },
        { width: 844, height: 390 },
        { width: 1280, height: 480 },
        { width: 1440, height: 900 }
    ]) {
        await page.setViewportSize(viewport);
        await expectViewportFit(page);
        expect(await originalIframe!.evaluate(element => element.isConnected)).toBe(true);
    }
    expect(previewRequests).toBe(0);
});

test("viewport constraints do not leak to other routes after client navigation", async ({ page, goto }) => {
    await goto("/about", { waitUntil: "hydration" });
    await expect(page.locator("[data-fit-viewport=true]")).toHaveCount(0);

    await page.locator("header a[href='/']").click();
    await expect(page).toHaveURL(/\/$/);
    await expectViewportFit(page);

    await page.goBack();
    await expect(page.getByRole("heading", { name: "About Page" })).toBeVisible();
    await expect(page.locator("[data-fit-viewport=true]")).toHaveCount(0);

    await page.locator("main").evaluate((main) => {
        const content = document.createElement("div");
        content.style.height = "200vh";
        main.append(content);
    });
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(page.viewportSize()!.height);
});
