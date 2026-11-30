# Security Review

- **Date:** 2026-11-30
- **Scope:** the whole repository at `d0b9c45` plus the uncommitted working tree on `issue-17/dashboard-ui` (auth, env, database schema, SSR session handling, pages, components, Nuxt config, CI workflow, dependencies).
- **Result:** no critical or high-severity issues; 1 medium and 3 low confirmed issues, plus hardening suggestions. No fixes have been applied yet.

## Summary

| #   | Severity  | File                               | Lines | Vulnerability                                                                                        | Confidence |
| --- | --------- | ---------------------------------- | ----- | ---------------------------------------------------------------------------------------------------- | ---------- |
| 1   | 🟡 MEDIUM | [lib/auth.ts](./lib/auth.ts)       | 27-32 | Any GitHub user can sign up and get a valid session; no allowlist, role or server-side authorization | 9/10       |
| 2   | ⚪ LOW    | [package.json](./package.json)     | 44    | Nuxt 4.6.2 has published advisories (SSR error disclosure, route-rule/middleware path bypass)        | 9/10       |
| 3   | ⚪ LOW    | [nuxt.config.ts](./nuxt.config.ts) | 38-40 | No security headers; pages can be framed (clickjacking)                                              | 8/10       |
| 4   | ⚪ LOW    | [nuxt.config.ts](./nuxt.config.ts) | 13    | The admin portal can be indexed by search engines in production                                      | 7/10       |

## Confirmed issues

### 1. Any GitHub user can sign up and get a session (Medium; High once admin data exists)

**Where:** [lib/auth.ts](./lib/auth.ts) lines 27-32, with [app/pages/home.vue](./app/pages/home.vue) and [app/stores/auth.ts](./app/stores/auth.ts) line 64.

Better Auth creates an account automatically on the first social sign-in unless `disableSignUp` or `disableImplicitSignUp` is set (`better-auth/dist/api/routes/callback.mjs:153`). Neither is set. There is also no allowlist, no role column, no route middleware and no server-side authorization check. `/home`, the page users land on after signing in, has no guard.

**Scenario:** anyone with a GitHub account clicks **Login** on the public landing page and approves the GitHub prompt. That creates a `user`, an `account` and a valid `better-auth.session_token`. Today this only adds database rows. But any future server route or page that treats "has a session" as "is an admin" would expose location and log data to every GitHub user.

**Fix:** restrict sign-in to an allowlist, and check authorization on the server:

```ts
// lib/auth.ts
import { APIError } from "better-auth/api";

const adminEmails = new Set(env.ADMIN_EMAILS.split(",").map(email => email.trim().toLowerCase()));

export const auth = betterAuth({
    // ...
    socialProviders: {
        github: {
            clientId: env.AUTH_GITHUB_CLIENT_ID,
            clientSecret: env.AUTH_GITHUB_CLIENT_SECRET
        }
    },
    databaseHooks: {
        user: {
            create: {
                before: async (user) => {
                    if (!user.emailVerified || !adminEmails.has(user.email.toLowerCase())) {
                        throw new APIError("FORBIDDEN");
                    }
                }
            }
        },
        session: {
            create: {
                // Also reject sessions for users who were later removed from the allowlist.
                before: async (session) => { /* look up session.userId and throw if not allowed */ }
            }
        }
    }
});
```

Add a `role` or `isAdmin` column that a shared `requireAdmin(event)` server helper checks. Call it in every `server/api/*` handler, and add route middleware for `/home` so users see the right page. Client-side checks alone are not enough.

### 2. Nuxt 4.6.2 has published advisories (Low in the current code)

**Where:** [package.json](./package.json) line 44 (`nuxt: ^4.6.1`, which the lockfile resolves to 4.6.2).

`pnpm audit --prod` reports the following for `nuxt` / `@nuxt/nitro-server` versions below 4.6.4:

- **GHSA-96x6-fvhx-49hg:** in production, the message and data of unhandled errors thrown during SSR are sent to the client.
- **GHSA-9v7c-q64q-vv33, GHSA-r99w-jh2x-3mg9, GHSA-f3x9-2chm-73c8:** a path containing dot segments, a leading `//` or `%2F` bypasses `server/middleware` path checks and route rules.

The impact is low today for two reasons. The only SSR fetch (`fetchSession`) catches all of its errors. And there are no security-relevant route rules or path-based middleware yet. Both change as soon as issue 3 or an auth middleware is added.

**Fix:** `pnpm up nuxt@^4.6.4`. This also updates `@nuxt/nitro-server` and `@nuxt/vite-builder`. The other audit findings only affect builds or the dev server: node-forge (via listhen), seroval, serialize-javascript, glob and minimatch.

### 3. No security headers (Low now; Medium once admin actions exist)

**Where:** [nuxt.config.ts](./nuxt.config.ts) lines 38-40.

There is no CSP / `frame-ancestors`, `X-Frame-Options`, HSTS, `Referrer-Policy` or `X-Content-Type-Options` anywhere. There is no `nuxt-security` module and there are no Nitro header rules.

**Scenario:** any site can load the portal in a transparent iframe and trick a signed-in admin into clicking. Today the only button is Login, and GitHub refuses to be framed, so the practical impact is small.

**Fix:** upgrade Nuxt first (issue 2) so these rules cannot be bypassed with path tricks. Then add:

```ts
// nuxt.config.ts
export default defineNuxtConfig({
    routeRules: {
        "/**": {
            headers: {
                "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; frame-src https://tulasi.network",
                "X-Frame-Options": "DENY",
                "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
                "Referrer-Policy": "strict-origin-when-cross-origin",
                "X-Content-Type-Options": "nosniff",
                "Permissions-Policy": "camera=(), microphone=(), geolocation=()"
            }
        },
        "/": { prerender: false }
    }
});
```

Alternatively, use the `nuxt-security` module.

### 4. The admin portal can be indexed by search engines (Low)

**Where:** [nuxt.config.ts](./nuxt.config.ts) line 13.

`@nuxtjs/robots` 7.0.2 marks the site as indexable whenever the site environment is `production` (`@nuxtjs/robots/dist/module.mjs:486`). Only `/error` sets `noindex`.

**Scenario:** the login page shows up in search results, which tells attackers where the admin portal lives.

**Fix:**

```ts
// nuxt.config.ts
export default defineNuxtConfig({
    site: { indexable: false },
    robots: { disallow: ["/"] }
});
```

You can also add `X-Robots-Tag: noindex, nofollow` to the `/**` header rule from issue 3.

## Hardening suggestions (not currently exploitable)

| #   | Where                                                                                                                 | Recommendation                                                                                                                                                                                                                                                                                                                                            |
| --- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H1  | [lib/env.ts](./lib/env.ts) lines 13-14                                                                                | `BETTER_AUTH_SECRET: z.string()` accepts short or weak values; Better Auth only logs a warning if it is under 32 characters. Use `z.string().min(32)`. Better Auth marks session cookies `Secure` only when `BETTER_AUTH_URL` starts with `https://`, so require https in production.                                                                     |
| H2  | [app/plugins/auth-session.ts](./app/plugins/auth-session.ts), [app/stores/auth.ts](./app/stores/auth.ts) lines 89-116 | The SSR page payload contains the user's name and email. Nothing caches it today, but a CDN in front could serve one user's page to another. Send `Cache-Control: private, no-store`, and never add `swr`/`isr`/`cache` route rules to these pages. The Set-Cookie forwarding is correct: it only re-emits `better-auth.*` cookies from the same request. |
| H3  | [app/components/HomePreview.vue](./app/components/HomePreview.vue) line 70                                            | The preview iframe has no sandbox. Use `sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer" loading="lazy"`, and never add `allow-top-navigation` or `allow-popups`.                                                                                                                                                                   |
| H4  | [lib/auth.ts](./lib/auth.ts)                                                                                          | GitHub OAuth access tokens are stored in plaintext in `account.access_token`. Set `account: { encryptOAuthTokens: true }`.                                                                                                                                                                                                                                |
| H5  | [nuxt.config.ts](./nuxt.config.ts) (no `csrfArmor` key)                                                               | The CSRF secret is random per process, so tokens break across restarts and instances. It is also not tied to the session. Configure `csrfArmor.secret` from the environment, enable `sessionBinding`, and register a session resolver that calls `auth.api.getSession`.                                                                                   |
| H6  | [.github/workflows/ci.yml](./.github/workflows/ci.yml) lines 16-22, 33                                                | Real Turso, GitHub OAuth and auth secrets are exposed to every step, including `pnpm install`, although the job only runs lint and typecheck. Use placeholder values, pin actions to commit SHAs, and restrict the `ci` environment to protected branches.                                                                                                |
| H7  | [tests/auth-status.spec.ts](./tests/auth-status.spec.ts) lines 22-27, 35-46                                           | This test inserts users and signed sessions into whatever database `.env` points at. Make it refuse to run unless `TURSO_DATABASE_URL` is a local file or localhost URL.                                                                                                                                                                                  |
| H8  | [package.json](./package.json)                                                                                        | Pre-release packages in production: `drizzle-orm 1.0.0-rc.6`, and `ipx 4.0.0-beta.1` (pulled in by `@nuxt/image`, serves `/_ipx`). Track their releases and advisories, and do not set `IPX_HTTP_ALLOW_ALL_DOMAINS`.                                                                                                                                      |

## Checked and found safe

- **Committed secrets:** no secrets are tracked or in git history. `.env`, `local.db*`, `playwright-report/`, `test-results/`, `.output` and `.data` are ignored and were never committed.
- **Open redirects:** Better Auth checks `callbackURL` and `errorCallbackURL` against the trusted origins, which default to the `BETTER_AUTH_URL` origin. The configured values are relative paths.
- **XSS on `/error`:** the error code must match `^\w{1,64}$`, is only used for an `Object.hasOwn` table lookup, and is rendered as escaped text. `error_description` is never rendered, and there is no `v-html` anywhere.
- **Preferences cookie:** it is parsed by `destr`, which guards against prototype pollution, and then type-checked before use.
- **Dev tooling in production:** devtools, `@nuxt/hints` and `@nuxt/test-utils/module` only run in dev or test.
- **Secrets in the client bundle:** `lib/env` is only imported on the server and by `nuxt.config.ts`.
- **CSRF on `/api/auth/*`:** POSTs are protected both by csrf-armor's signed double-submit token and by Better Auth's own origin and fetch-metadata checks.
