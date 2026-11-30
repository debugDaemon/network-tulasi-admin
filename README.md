# Project NewsLog

[![Nuxt UI](https://img.shields.io/badge/Made%20with-Nuxt%20UI-00DC82?logo=nuxt&labelColor=020420)](https://ui.nuxt.com)

Use this template to get started with [Nuxt UI](https://ui.nuxt.com) quickly.

- [Live demo](https://starter-template.nuxt.dev/)
- [Documentation](https://ui.nuxt.com/docs/getting-started/installation/nuxt)

<a href="https://starter-template.nuxt.dev/" target="_blank">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://ui.nuxt.com/assets/templates/nuxt/starter-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="https://ui.nuxt.com/assets/templates/nuxt/starter-light.png">
    <img alt="Nuxt Starter Template" src="https://ui.nuxt.com/assets/templates/nuxt/starter-light.png" width="830" height="466">
  </picture>
</a>

> The starter template for Vue is on https://github.com/nuxt-ui-templates/starter-vue.

## Quick Start

```bash [Terminal]
pnpm create nuxt@latest -- -t ui
```

## Deploy your own

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-name=starter&repository-url=https%3A%2F%2Fgithub.com%2Fnuxt-ui-templates%2Fstarter&demo-image=https%3A%2F%2Fui.nuxt.com%2Fassets%2Ftemplates%2Fnuxt%2Fstarter-dark.png&demo-url=https%3A%2F%2Fstarter-template.nuxt.dev%2F&demo-title=Nuxt%20Starter%20Template&demo-description=A%20minimal%20template%20to%20get%20started%20with%20Nuxt%20UI.)

## Setup

Make sure to install the dependencies:

```bash
pnpm install
```

## Database timestamps

Pass JavaScript `Date` values to Drizzle for all timestamps, including event
and expiry times. SQLite stores them as integer Unix milliseconds. On insert,
SQLite defaults both `createdAt` and `updatedAt` to the current time. On update,
Drizzle refreshes `updatedAt` unless explicitly supplied; raw SQL updates must
set it themselves.

## Authentication (GitHub)

The landing page's **Authenticate** button and the navbar's **Login** button sign in
with GitHub through [Better Auth](https://www.better-auth.com), and the navbar's
account menu logs out. The Pinia store in `app/stores/auth.ts` (`useAuthStore`) owns
the client, a `loading` state, a `login()` action, a `logout()` action with its
`loggingOut` state, and the signed-in `user`, so any number of call-to-action buttons
can bind `authStore.loading` and call `authStore.login`. The Better Auth handler is
mounted at `server/api/auth/[...all].ts`.

- Set `AUTH_GITHUB_CLIENT_ID`, `AUTH_GITHUB_CLIENT_SECRET`, `BETTER_AUTH_SECRET` and
  `BETTER_AUTH_URL` in `.env`.
- Register `${BETTER_AUTH_URL}/api/auth/callback/github` as the GitHub OAuth
  app's authorization callback URL.
- Browse the app through the exact `BETTER_AUTH_URL` host (for example
  `http://localhost:3000`, not `127.0.0.1`), otherwise the OAuth state cookie is
  not sent back on the callback.
- The auth client sends the `@csrf-armor/nuxt` token in the `x-csrf-token`
  header; the CSRF middleware rejects `/api/auth/*` POSTs without it.
- After a successful sign-in GitHub redirects to `/home`.
- `loading` stays `true` from the click until the browser leaves for GitHub, so
  the button shows its spinner for the whole redirect; it is cleared only when
  the attempt fails.
- Errors: a request that fails before leaving for GitHub (CSRF 403, rate limit,
  server error, offline) shows a toast. A failure after GitHub redirects back
  (declined authorization, expired state, unverified email, ...) lands on
  `/error?error=<code>`, which `app/pages/error.vue` renders as an alert with a
  retry button. `app/utils/authErrors.ts` maps each code to its message; unknown
  codes get a generic message and `error_description` is never rendered. Both
  `errorCallbackURL` and `onAPIError.errorURL` in `lib/auth.ts` point at `/error`.
- Status: when logged in, the navbar shows the GitHub profile picture and display
  name (avatar only below the `sm` breakpoint); when logged out it shows **Login**.
  The session is checked on the server, in-process, by
  `getAuthSession(event)` in `server/utils/auth-session.ts`, which calls Better
  Auth's `auth.api.getSession` at most once per request (no internal HTTP round
  trip). `server/middleware/auth-session.ts` exposes it lazily as
  `event.context.getAuthSession`, so assets and `/api/auth/*` requests never
  query the database. During SSR, `app/plugins/auth-session.ts` calls
  `authStore.fetchSession()`, which reads that context, so the first paint is
  already correct. App code never imports `lib/auth` or server utilities.
  Pinia hydrates only the UI's user fields (name, email and image), never session
  tokens. Nuxt's `callOnce` reuses both signed-in and anonymous results, so
  hydration makes **zero client `/api/auth/get-session` requests**. Browser
  lookups (client-only rendering and protected-page navigations) call
  `GET /api/auth/get-session` with a 10-second timeout and no automatic retries.
  Cookies that Better Auth refreshes during the check are forwarded to the
  browser so the session keeps sliding. Any response that reads the session is
  marked `private, no-store`. Concurrent browser lookups share one request.
  An unavailable auth service shows a generic, retryable 503 error instead of
  silently logging the user out; only a missing session (including one deleted
  while being renewed) is treated as logged out.
- Logout: clicking the avatar opens an account menu with the user's avatar, name
  and email, then a red **Log out** item with a logout icon. `authStore.logout()`
  calls `POST /api/auth/sign-out`, which deletes the session row and clears the
  session cookie, then navigates to the landing page (`/`). While the request runs,
  the avatar button shows a spinner. If it fails, a "Log out failed" toast appears
  and the user stays signed in on the current page.
- Protected routes: pages that require sign-in opt in with
  `definePageMeta({ middleware: "auth" })` (currently `/home`). `app/middleware/auth.ts`
  redirects guests to the landing page (`/`), on the server for a direct visit and in
  the browser for client-side navigation. Later client-side visits to protected
  pages revalidate the session to detect expiry or revocation (including logout
  in another tab); the initial hydration does not. There is no background polling
  or focus-triggered lookup. This middleware controls navigation, not API
  authorization: protected server endpoints must call
  `const { user } = await requireAuthSession(event)`, which returns 401 for
  guests and reuses the request's session lookup.
- `tests/auth-status.spec.ts` seeds a user and session into the database from
  `.env` (deleted after each test), so `pnpm dev:db` must be running.

## Development Server

Start the development server on `http://localhost:3000`:

```bash
pnpm dev
```

## Production

Build the application for production:

```bash
pnpm build
```

Locally preview production build:

```bash
pnpm preview
```

Check out the [deployment documentation](https://nuxt.com/docs/getting-started/deployment) for more information.

## Commit and push checks

Use Node 24 and the pnpm version declared in `package.json`, matching GitHub CI.
`pnpm install` installs the Husky hooks through the `prepare` script. If hooks
are missing in an existing checkout, run `pnpm run prepare` to reinstall them.

- **Before a commit:** lint-staged auto-fixes staged files supported by ESLint,
  including Markdown, JSON and YAML, then the full repository is linted and
  type-checked. A failed check aborts the commit.
- **Before a push:** commit or stash all changes (including untracked files).
  The hook verifies that outgoing commits match the checked-out commit, then
  repeats the full lint and typecheck without auto-fixing. A dirty checkout or a
  failed check aborts the push. Push other branches from their own checkout so
  their code, rather than the current branch's files, is checked.

Both hooks run in `CI=true` mode to avoid editor-specific lint behavior and use
the same `check` script as GitHub:

```bash
CI=true pnpm run check
```

This runs Oxlint, repository-wide ESLint (including documentation/configuration),
and Nuxt's TypeScript check. Browser tests are separate. GitHub CI remains the
final check in a clean environment; local hooks cannot prevent failures caused
by runner/dependency issues or deliberate hook bypasses.

## Home page layout

The home page opts into a viewport-height layout through `fitViewport` page
metadata. Below 480px and at desktop widths (1024px+), its header and footer remain
visible while the hero fills the remaining height. CSS dynamic viewport units
handle window and fullscreen resizing without reloading the page. Other routes
retain normal document scrolling.
Below the desktop breakpoint (1024px), the hero stacks its iframe beneath the
centered text and actions, including in mobile landscape. The header's hamburger
menu lists the same navigation links as the desktop header, and the footer keeps
the copyright and GitHub link on one compact row. Below 480px the hero title is
28px and its description 16px. The preferences dialog uses a narrower card with
compact spacing below the desktop breakpoint.
At intermediate widths (480–1023px, including phone landscape), the page scrolls
when needed instead of constraining the hero to the viewport height. The hero
uses a 24px heading, 14px description and button text, and a 24px gap before the
preview. The 16:9 iframe fills the available width inside the page gutters, with
an even 8px frame padding and 1px border rather than wide empty side bands.
On desktop the hero uses approximately 40/60 text/preview columns, with the text
aligned to the header container and the preview flush to the right viewport edge.
The preview lives in `app/components/HomePreview.vue`, which also exports the
`PreviewStatus` type (`"Live" | "Down" | "Init"`). The iframe keeps a fixed 16:9
aspect ratio in normal and fullscreen modes. CSS fits its cloudy, blurred frame
into the available area without resize listeners or iframe reloads.
Height-limited windows can leave space to the frame's left. The frame tint
follows the status: green for Live, red for Down, yellow for Init, with deeper
tints in dark mode. The frame's taller top band shows the status with a daisyUI
status dot, `url: tulasi.network` centered in medium weight, and the user count.
On desktop the frame is open on the right, so the iframe is flush with the
viewport edge with square right corners. The left label lines up with the
iframe and the user count is inset 8px. On mobile the iframe stays inset inside
the frame. The page passes static placeholder `status` and `users` props, not
live health or analytics data. On mobile and tablet, the embedded site uses a
1024-by-576 viewport scaled to fit the frame, so its content reads as a website
preview rather than an enlarged mobile page. A ResizeObserver updates only the
scale when the frame resizes; desktop rendering remains unchanged.

The embedded website remains an interactive iframe; its internal scrolling is
independent of the outer page's scrolling. Feature and CTA sections remain
commented out. Component styles use scoped SCSS, compiled with the Sass
development dependency; the shared Tailwind/daisyUI stylesheet remains global.

Run the viewport regression checks with:

```bash
pnpm exec playwright test tests/home-viewport.spec.ts --project=chromium
```

## Landing-page display preferences

On the first `/` visit without a saved preference, a server-rendered Nuxt UI `UModal`
shows **Privacy & preferences** before the landing page. The header, hero,
footer and preview iframe are not mounted or requested until the user continues.
The modal explains essential storage separately from optional preferences.
**Accept & Continue** and **Reject optional & Continue** have equal visual
prominence. Either action honors the visibly optional, prechecked **Enter
fullscreen** checkbox and requests fullscreen directly from the click if selected.
Closing the dialog, clicking outside it or pressing Escape records **rejection**
and continues without requesting fullscreen. The header provides
privacy-preferences and fullscreen controls on tablet and desktop (640px and
wider); both header buttons are hidden on mobile to keep the header uncluttered.

When fullscreen is selected, the landing page mounts only after the browser's
fullscreen request settles, so its first appearance is fullscreen if granted.
If unchecked, unsupported or denied, the page opens normally; failed requests
show an error. The modal actions cannot be repeated or dismissed while the
request is pending. Navigating away remains possible and cleans up late requests.
This gate also excludes landing content from the initial server HTML; JavaScript
is required to enter on a first visit. Saved preferences are read on the server,
so returning visitors see the landing page without a popup flash or fullscreen request.
The landing route is server-rendered per request, not pre-rendered or shared-cache
HTML, because its initial gate depends on this cookie. Deploy it with the Nuxt
server; static-only generation cannot provide this per-visitor server behavior.

The `tulasi-landing-preferences-v2` first-party cookie records the optional-storage
choice (`accepted` or `rejected`), fullscreen checkbox preference and expiry.
It lasts **180 days from the most recent choice**, across reloads, tabs and browser
restarts. This is a renewal policy, not a universal legal standard. Expired,
invalid or deleted preferences show the dialog again. The privacy control reopens
the dialog to review/change the choice and renew its expiry. The cookie uses
`SameSite=Lax`, path `/`, and `Secure` in production.
This versioned key is the future integration point,
**not an enforcement mechanism or a compliance-grade consent audit record**.
No service currently reads it to enable/block storage or tracking. Future
integrations must validate its value, treat absent/invalid values as no consent,
and apply it before optional resources load. If the browser blocks persistence,
a warning is displayed and an in-memory dismissal lasts for the current app
lifecycle. No authentication material is stored in this cookie. Older tab-scoped
v1 markers are no longer read; existing visitors make a one-time renewed choice.

Fullscreen is never requested on load, on a stored preference, or after a user
exits. Unsupported browsers (notably whole-page fullscreen on iPhone Safari)
show an explanation and allow normal browsing. Request/exit failures are
reported rather than retried automatically. Browser exit events update the
toggle, and leaving `/` exits only a fullscreen session owned by this feature,
including a request that finishes after navigation. Existing viewport sizing
is preserved; the embedded preview now loads only after the entry gate opens.

### Storage inventory and release prerequisites

The dialog is a **preference-recording interface, not an implemented consent
enforcement system**. Its concise optional-storage copy describes saving a choice
for services when connected. It does not
clear or reconfigure authentication/security storage. Generic optional-storage
categories are future-facing; no analytics integration was identified in the
inspected application source. Real integrations must enforce both acceptance
and rejection before deployment as a cookie-consent system.

Source/dependency inspection identified:

| Storage                                | Owner / purpose                                          | Boundary                                                                   |
| -------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------- |
| `csrf-token` cookie                    | Configured `@csrf-armor/nuxt` module; CSRF protection    | Verify actual response attributes and lifecycle in deployment              |
| `nuxt-color-mode` localStorage         | Nuxt color mode; selected display theme                  | An explicit preference, not an authentication token                        |
| `tulasi-landing-preferences-v2` cookie | This feature; privacy/display preference, 180-day expiry | Records a choice only; no tracking enforcement or fullscreen authorization |
| Unknown gateway/SSO storage            | Deployment access gateway, if configured                 | Not implemented or controlled by this repository                           |
| Unknown embedded-site storage/tracking | The `https://tulasi.network` iframe, loaded after entry  | Acceptance/rejection is not enforced inside this cross-origin site         |

**Before production rollout**, inventory cookies, other browser storage and
tracking requests in an authorized deployment: before login, during SSO, after
login/logout, and within the embedded site. Record names/purpose/issuer,
lifetimes and security attributes, **not token values or credentials**. Verify
the gateway's actual session policy and jurisdiction-specific notice/consent
requirements with the operator. Local tests do not certify these external
systems or their privacy compliance.

Necessary session, gateway/SSO and CSRF storage must remain independent of any
future optional-cookie rejection. If optional tracking is identified, disclose
its actual purpose and implement real acceptance/rejection and withdrawal
before enabling it. In particular, an optional tracking iframe must not load
before consent; a later rejection cannot undo requests already made. The entry
gate delays the preview but still loads it after either choice; rejection-based
tracking enforcement is not implemented here.
Browser-level blocking of all cookies is different and can prevent
cookie-authenticated sessions from working.

Run the landing display and existing viewport checks together:

```bash
pnpm exec playwright test tests/landing-display.spec.ts tests/home-viewport.spec.ts --project=chromium
```

The display tests include real Chromium fullscreen entry/exit and simulated
unsupported, rejected, delayed and externally owned fullscreen states.
Verify supported desktop/Android browsers and the iPhone/iPad fallback behavior
on actual target devices before rollout.

## Renovate integration

Install [Renovate GitHub app](https://github.com/apps/renovate/installations/select_target) on your repository and you are good to go.
