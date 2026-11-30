/* eslint-disable node/no-process-env */
import type { BrowserContext, Route } from "@playwright/test";

import { createClient } from "@libsql/client";
import { expect, test } from "@nuxt/test-utils/playwright";
import { Buffer } from "node:buffer";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

// The first request to a fresh Nuxt dev server includes Vite compilation.
test.describe.configure({ timeout: 90000 });

test.use({
    channel: "chromium",
    nuxt: { dev: true, serverStartTimeout: 120000, setupTimeout: 180000 }
});

const githubAuthorizeUrl = "https://github.com/login/oauth/authorize?client_id=fixture";
const githubAvatarUrl = "https://avatars.githubusercontent.com/u/583231?v=4";
const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

if (!process.env.BETTER_AUTH_SECRET) {
    process.loadEnvFile(fileURLToPath(new URL("../.env", import.meta.url)));
}

// The dev server under test reads the session from this database, so signed-in tests seed real rows.
const db = createClient({ url: process.env.TURSO_DATABASE_URL!, authToken: process.env.TURSO_AUTH_TOKEN });
const seededEmails: string[] = [];

// Inserts a GitHub-like user with a live session and hands the browser the signed cookie Better Auth expects.
// Returns the email and token so tests can inspect the account menu and verify whether logout removed the session.
async function signIn(context: BrowserContext, baseURL: string, name: string) {
    const email = `auth-status-${randomUUID()}@example.test`;
    seededEmails.push(email);

    const { rows } = await db.execute({
        sql: "INSERT INTO user (name, email, email_verified, image) VALUES (?, ?, 1, ?) RETURNING id",
        args: [name, email, githubAvatarUrl]
    });
    const token = randomBytes(24).toString("base64url");
    await db.execute({
        sql: "INSERT INTO session (expires_at, token, user_id) VALUES (?, ?, ?)",
        args: [Date.now() + 7 * 24 * 60 * 60 * 1000, token, rows[0]!.id]
    });

    const signature = createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update(token).digest("base64");
    await context.addCookies([{ name: "better-auth.session_token", value: encodeURIComponent(`${token}.${signature}`), url: baseURL }]);
    return { email, token };
}

test.beforeEach(async ({ page }) => {
    await page.route("https://github.com/**", route => route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><title>GitHub fixture</title><p>GitHub</p>"
    }));
    await page.route("https://avatars.githubusercontent.com/**", route => route.fulfill({ contentType: "image/png", body: pixel }));
});

test.afterEach(async () => {
    // Deleting the user cascades to its sessions.
    for (const email of seededEmails.splice(0)) {
        await db.execute({ sql: "DELETE FROM user WHERE email = ?", args: [email] });
    }
});

test("The navbar shows a Login button that starts GitHub sign-in when logged out", async ({ page, goto }) => {
    let body: unknown;
    await page.route("**/api/auth/sign-in/social", async (route: Route) => {
        body = route.request().postDataJSON();
        await route.fulfill({ json: { url: githubAuthorizeUrl, redirect: true } });
    });

    // Use a public page: /home is protected and would redirect this logged-out test to the landing page.
    await goto("/about", { waitUntil: "hydration" });
    const navbar = page.getByRole("banner");
    await expect(navbar.getByRole("img")).toHaveCount(0);

    await navbar.getByRole("button", { name: "Login", exact: true }).click();
    await page.waitForURL(githubAuthorizeUrl);
    expect(body).toMatchObject({ provider: "github", callbackURL: "/home" });
});

test("The navbar shows the GitHub avatar and display name when logged in", async ({ page, context, baseURL, goto }) => {
    await signIn(context, baseURL!, "Octo Cat");

    await goto("/home", { waitUntil: "hydration" });
    const navbar = page.getByRole("banner");

    await expect(navbar.getByRole("img", { name: "Octo Cat" })).toHaveAttribute("src", githubAvatarUrl);
    await expect(navbar.getByText("Octo Cat", { exact: true })).toBeVisible();
    await expect(navbar.getByRole("button", { name: "Login" })).toHaveCount(0);
});

test("SSR sessions hydrate without a client lookup and revalidate on protected navigation", async ({ page, context, baseURL, goto }) => {
    await page.route("https://tulasi.network/**", route => route.fulfill({ contentType: "text/plain", body: "Preview fixture" }));
    const sessionRequests: string[] = [];
    const hydrationWarnings: string[] = [];
    page.on("request", (request) => {
        if (new URL(request.url()).pathname === "/api/auth/get-session") {
            sessionRequests.push(request.method());
        }
    });
    page.on("console", (message) => {
        if (/hydration.*mismatch/i.test(message.text())) {
            hydrationWarnings.push(message.text());
        }
    });

    const guestResponse = await goto("/about", { waitUntil: "hydration" });
    const guestHeader = (await guestResponse!.text()).match(/<header\b[\s\S]*?<\/header>/)?.[0];
    expect(guestHeader).toContain("Login");
    await expect(page.getByRole("banner").getByRole("button", { name: "Login", exact: true })).toBeVisible();
    expect(sessionRequests).toEqual([]);

    const { token } = await signIn(context, baseURL!, "SSR Session Fixture");
    // A still-valid session old enough for Better Auth's sliding refresh.
    await db.execute({
        sql: "UPDATE session SET expires_at = ? WHERE token = ?",
        args: [Date.now() + 5 * 24 * 60 * 60 * 1000, token]
    });

    const signedInResponse = await goto("/home", { waitUntil: "hydration" });
    const html = await signedInResponse!.text();
    const signedInHeader = html.match(/<header\b[\s\S]*?<\/header>/)?.[0];
    expect(signedInHeader).toContain("Account menu for SSR Session Fixture");
    expect(signedInHeader).not.toContain(">Login<");
    expect(html).not.toContain(token);
    expect(signedInResponse!.headers()["cache-control"]).toBe("private, no-store");
    const sessionCookie = (await signedInResponse!.headersArray())
        .find(header => header.name.toLowerCase() === "set-cookie" && header.value.startsWith("better-auth.session_token="));
    expect(sessionCookie?.value).toMatch(/;\s*HttpOnly\b/i);
    expect((await context.cookies()).find(cookie => cookie.name === "better-auth.session_token")?.expires)
        .toBeGreaterThan(Date.now() / 1000 + 6 * 24 * 60 * 60);
    await expect(page.getByRole("banner").getByRole("button", { name: "Account menu for SSR Session Fixture" })).toBeVisible();
    expect(sessionRequests).toEqual([]);

    // Use Nuxt's dev-exposed router because the placeholder header has no link to /home yet.
    await page.evaluate(() => {
        if (!window.useNuxtApp) {
            throw new Error("Nuxt app is not available");
        }
        return window.useNuxtApp().$router.push("/about");
    });
    await page.waitForURL(new URL("/about", baseURL).href);
    expect(sessionRequests).toEqual([]);

    await db.execute({ sql: "DELETE FROM session WHERE token = ?", args: [token] });
    await page.evaluate(() => {
        if (!window.useNuxtApp) {
            throw new Error("Nuxt app is not available");
        }
        return window.useNuxtApp().$router.push("/home");
    });
    await page.waitForURL(new URL("/", baseURL).href);
    await expect(page.getByRole("dialog", { name: "Privacy & preferences" })).toBeVisible();
    expect(sessionRequests).toEqual(["GET"]);

    const expired = await signIn(context, baseURL!, "Expired Session Fixture");
    await db.execute({
        sql: "UPDATE session SET expires_at = ? WHERE token = ?",
        args: [Date.now() - 1000, expired.token]
    });
    await goto("/home", { waitUntil: "hydration" });
    expect(new URL(page.url()).pathname).toBe("/");
    expect((await context.cookies()).map(cookie => cookie.name)).not.toContain("better-auth.session_token");
    expect(sessionRequests).toEqual(["GET"]);
    expect(hydrationWarnings).toEqual([]);
});

test("The navbar keeps only the avatar on small screens", async ({ page, context, baseURL, goto }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { email } = await signIn(context, baseURL!, "Octo Cat");

    await goto("/home", { waitUntil: "hydration" });
    const navbar = page.getByRole("banner");

    await expect(navbar.getByRole("img", { name: "Octo Cat" })).toBeVisible();
    await expect(navbar.getByText("Octo Cat", { exact: true })).toBeHidden();

    // The hidden name is still reachable from the account menu.
    await navbar.getByRole("button", { name: "Account menu for Octo Cat" }).click();
    const menu = page.getByRole("menu");
    await expect(menu.getByText("Octo Cat", { exact: true })).toBeVisible();
    await expect(menu.getByText(email, { exact: true })).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "Log out" })).toBeInViewport();
});

test("Clicking the avatar opens an account menu with a Log out option", async ({ page, context, baseURL, goto }) => {
    const { email } = await signIn(context, baseURL!, "Octo Cat");

    await goto("/home", { waitUntil: "hydration" });
    const trigger = page.getByRole("banner").getByRole("button", { name: "Account menu for Octo Cat" });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("menu")).toHaveCount(0);

    await trigger.click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(menu.getByText("Octo Cat", { exact: true })).toBeVisible();
    await expect(menu.getByText(email, { exact: true })).toBeVisible();

    const logOut = menu.getByRole("menuitem", { name: "Log out" });
    await expect(logOut).toBeVisible();
    await expect(logOut.locator("[data-slot='itemLeadingIcon']")).toHaveClass(/\bi-lucide:log-out\b/);
    await expect(logOut.locator("[data-slot='itemLeadingIcon']")).toBeVisible();
});

test("Log out ends the session and returns to the landing page", async ({ page, context, baseURL, goto }) => {
    const { token } = await signIn(context, baseURL!, "Octo Cat");

    await goto("/home", { waitUntil: "hydration" });
    await page.getByRole("banner").getByRole("button", { name: "Account menu for Octo Cat" }).click();
    await page.getByRole("menuitem", { name: "Log out" }).click();

    await page.waitForURL(new URL("/", baseURL).href);
    await expect(page.getByRole("dialog", { name: "Privacy & preferences" })).toBeVisible();

    // Better Auth deleted the session row and the browser no longer holds the session cookie.
    const { rows } = await db.execute({ sql: "SELECT count(*) AS sessions FROM session WHERE token = ?", args: [token] });
    expect(rows[0]!.sessions).toBe(0);
    expect((await context.cookies()).map(cookie => cookie.name)).not.toContain("better-auth.session_token");

    // The session is gone, so the protected page now sends the guest back to the landing page.
    await goto("/home", { waitUntil: "hydration" });
    expect(new URL(page.url()).pathname).toBe("/");
});

test("A guest opening a protected route is redirected to the landing page", async ({ page, goto }) => {
    await goto("/home", { waitUntil: "hydration" });

    expect(new URL(page.url()).pathname).toBe("/");
    await expect(page.getByRole("dialog", { name: "Privacy & preferences" })).toBeVisible();
    await expect(page.getByText("Welcome to the Home Page")).toHaveCount(0);
});

test("A failed log out keeps the user signed in and explains why", async ({ page, context, baseURL, goto }) => {
    const { token } = await signIn(context, baseURL!, "Octo Cat");
    await page.route("**/api/auth/sign-out", route => route.fulfill({ status: 500, json: { message: "raw server text" } }));

    await goto("/home", { waitUntil: "hydration" });
    const trigger = page.getByRole("banner").getByRole("button", { name: "Account menu for Octo Cat" });
    await trigger.click();
    await page.getByRole("menuitem", { name: "Log out" }).click();

    // Exact matching skips the toast's hidden aria-live announcer, which repeats the title and description.
    await expect(page.getByText("Log out failed", { exact: true })).toBeVisible();
    await expect(page.getByText("Our server hit a problem. Please try again in a moment.", { exact: true })).toBeVisible();
    await expect(trigger).toBeEnabled();
    expect(new URL(page.url()).pathname).toBe("/home");

    // The failed request must leave the server session intact.
    const { rows } = await db.execute({ sql: "SELECT count(*) AS sessions FROM session WHERE token = ?", args: [token] });
    expect(rows[0]!.sessions).toBe(1);
});
