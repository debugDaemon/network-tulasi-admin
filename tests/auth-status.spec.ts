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

    await goto("/home", { waitUntil: "hydration" });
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

test("The navbar keeps only the avatar on small screens", async ({ page, context, baseURL, goto }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(context, baseURL!, "Octo Cat");

    await goto("/home", { waitUntil: "hydration" });
    const navbar = page.getByRole("banner");

    await expect(navbar.getByRole("img", { name: "Octo Cat" })).toBeVisible();
    await expect(navbar.getByText("Octo Cat", { exact: true })).toBeHidden();
});
