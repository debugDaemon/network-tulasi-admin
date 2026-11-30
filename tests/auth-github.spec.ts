import type { Page, Route } from "@playwright/test";

import { expect, test } from "@nuxt/test-utils/playwright";

// The first request to a fresh Nuxt dev server includes Vite compilation.
test.describe.configure({ timeout: 90000 });

test.use({
    channel: "chromium",
    nuxt: { dev: true, serverStartTimeout: 120000, setupTimeout: 180000 }
});

const githubAuthorizeUrl = "https://github.com/login/oauth/authorize?client_id=fixture";

test.beforeEach(async ({ page }) => {
    await page.route("https://tulasi.network/**", route => route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>Preview fixture</title><p>Preview</p>"
    }));
    await page.route("https://github.com/**", route => route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>GitHub fixture</title><p>GitHub</p>"
    }));
});

async function enterLanding(page: Page, goto: (url: string, options: { waitUntil: "hydration" }) => Promise<unknown>) {
    await goto("/", { waitUntil: "hydration" });
    const dialog = page.getByRole("dialog", { name: "Privacy & preferences" });
    await dialog.getByRole("checkbox", { name: "Enter fullscreen" }).uncheck();
    await dialog.getByRole("button", { name: "Accept & Continue", exact: true }).click();
    await expect(dialog).not.toBeVisible();
}

test("Authenticate sends a CSRF-protected GitHub sign-in request and follows the returned URL", async ({ page, goto }) => {
    let captured: { headers: Record<string, string>; body: unknown } | undefined;
    await page.route("**/api/auth/sign-in/social", async (route: Route) => {
        const request = route.request();
        captured = { headers: request.headers(), body: request.postDataJSON() };
        await route.fulfill({ json: { url: githubAuthorizeUrl, redirect: true } });
    });

    await enterLanding(page, goto);
    await page.getByRole("button", { name: "Authenticate", exact: true }).click();
    await page.waitForURL(githubAuthorizeUrl);

    expect(captured?.headers["x-csrf-token"]).toBeTruthy();
    expect(captured?.body).toMatchObject({ provider: "github", callbackURL: "/home", errorCallbackURL: "/error" });
});

test("Authenticate keeps the spinner after a successful request, not only while it is pending", async ({ page, goto }) => {
    let releaseSignIn!: () => void;
    const signInGate = new Promise<void>((resolve) => {
        releaseSignIn = resolve;
    });

    // redirect: false makes the client skip window.location, so the page stays put and the post-success state is observable.
    await page.route("**/api/auth/sign-in/social", async (route: Route) => {
        await signInGate;
        await route.fulfill({ json: { url: githubAuthorizeUrl, redirect: false } });
    });

    await enterLanding(page, goto);
    const button = page.getByRole("button", { name: "Authenticate", exact: true });
    await expect(button.locator(".animate-spin")).toHaveCount(0);

    await button.click();
    await expect(button.locator(".animate-spin")).toBeVisible();
    await expect(button).toBeDisabled();

    const signInResponse = page.waitForResponse("**/api/auth/sign-in/social");
    releaseSignIn();
    await signInResponse;

    // The request has resolved without an error, yet the browser would still be on its way to GitHub.
    await expect(button.locator(".animate-spin")).toBeVisible();
    await expect(button).toBeDisabled();
    expect(new URL(page.url()).pathname).toBe("/");
});

test("Authenticate reports a failed sign-in and stays on the landing page", async ({ page, goto }) => {
    await page.route("**/api/auth/sign-in/social", route => route.fulfill({
        status: 500,
        json: { message: "Provider unavailable" }
    }));

    await enterLanding(page, goto);
    const button = page.getByRole("button", { name: "Authenticate", exact: true });
    await button.click();

    // Exact matching skips the toast's hidden aria-live announcer, which repeats the title and description.
    await expect(page.getByText("GitHub sign-in failed", { exact: true })).toBeVisible();
    await expect(page.getByText("Our server hit a problem. Please try again in a moment.", { exact: true })).toBeVisible();
    await expect(button).toBeEnabled();
    await expect(button.locator(".animate-spin")).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe("/");
});

test("Authenticate explains a blocked request when the CSRF token is rejected", async ({ page, goto }) => {
    await page.route("**/api/auth/sign-in/social", route => route.fulfill({ status: 403, json: { message: "CSRF" } }));

    await enterLanding(page, goto);
    await page.getByRole("button", { name: "Authenticate", exact: true }).click();

    await expect(page.getByText("Your security token expired or the request was blocked. Refresh the page and try again.", { exact: true })).toBeVisible();
});

test("Authenticate explains an unreachable server", async ({ page, goto }) => {
    await page.route("**/api/auth/sign-in/social", route => route.abort("connectionrefused"));

    await enterLanding(page, goto);
    const button = page.getByRole("button", { name: "Authenticate", exact: true });
    await button.click();

    await expect(page.getByText("We could not reach the server. Check your connection and try again.", { exact: true })).toBeVisible();
    await expect(button).toBeEnabled();
});

test("The error page explains a declined GitHub authorization and offers a retry", async ({ page, goto }) => {
    await goto("/error?error=access_denied&error_description=Call+555-0100", { waitUntil: "hydration" });

    const alert = page.getByRole("alert").filter({ hasText: "Sign-in cancelled" });
    await expect(alert).toContainText("You declined GitHub's authorization request. Approve it to sign in.");
    await expect(page.getByText("Error code: access_denied")).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toBeEnabled();
    await expect(page.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
    // error_description comes from the URL, so it must never be rendered.
    await expect(page.getByText("555-0100")).toHaveCount(0);
});

test("The error page shows a generic message for an unknown code", async ({ page, goto }) => {
    await goto("/error?error=%3Cb%3Ehacked%3C%2Fb%3E", { waitUntil: "hydration" });

    await expect(page.getByRole("alert").filter({ hasText: "Sign-in failed" })).toContainText("Something went wrong on our side. Please try again.");
    await expect(page.getByText("Error code:")).toHaveCount(0);
});
