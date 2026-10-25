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

## Home page layout

The home page opts into a viewport-height layout through `fitViewport` page
metadata. Its header and footer remain visible while the hero fills the remaining
height. CSS dynamic viewport units handle window and fullscreen resizing without
reloading the page. Other routes retain normal document scrolling.
Below the desktop breakpoint (1024px), the hero stacks its iframe beneath the
text and actions, including in mobile landscape.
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
live health or analytics data. This sizes the iframe, not the embedded
website's zoom level.

The embedded website remains an interactive iframe; its internal scrolling is
independent of the non-scrolling outer page. Feature and CTA sections remain
commented out. Component styles use scoped SCSS, compiled with the Sass
development dependency; the shared Tailwind/daisyUI stylesheet remains global.

Run the viewport regression checks with:

```bash
pnpm exec playwright test tests/home-viewport.spec.ts --project=chromium
```

## Landing-page display preferences

On `/`, a native **Privacy & preferences** modal dims the background and explains
essential storage separately from optional analytics/personalization preferences.
**Accept & Continue** and **Reject optional & Continue** have equal visual
prominence. Either action honors the visibly optional, prechecked **Enter
fullscreen** checkbox and requests fullscreen directly from the click if selected.
Closing the dialog or pressing Escape does not change the privacy choice or
request fullscreen. The header provides privacy-preferences and fullscreen controls.

The optional-storage choice is recorded as `accepted` or `rejected` under
`tulasi:optional-storage-choice:v1` in `sessionStorage`, separately from fullscreen
and dismissal. It lasts for the tab session; the privacy control reopens the
dialog to review/change it. This versioned key is the future integration point,
**not an enforcement mechanism or a compliance-grade consent audit record**.
No service currently reads it to enable/block storage or tracking. Future
integrations must validate its value, treat absent/invalid values as no consent,
and apply it before optional resources load. Storage errors are reported and
the current choice remains available in memory.

The welcome dismissal is stored under `tulasi:landing-welcome:v1` in
`sessionStorage`: once per tab session, including reloads and client navigation.
Browsers may copy session storage when duplicating tabs or restore it when
restoring sessions; this is not a once-per-browser-session guarantee.
If storage is blocked, a warning is displayed and an in-memory dismissal lasts
for the current app lifecycle. No authentication material is stored there.

Fullscreen is never requested on load, on a stored preference, or after a user
exits. Unsupported browsers (notably whole-page fullscreen on iPhone Safari)
show an explanation and allow normal browsing. Request/exit failures are
reported rather than retried automatically. Browser exit events update the
toggle, and leaving `/` exits only a fullscreen session owned by this feature,
including a request that finishes after navigation. Existing viewport sizing
and the embedded preview remain unchanged.

### Storage inventory and release prerequisites

The dialog is a **preference-recording interface, not an implemented consent
enforcement system**. Its visible copy states that it saves the choice only and
does not enable/block cookies, analytics or the embedded website. It does not
clear or reconfigure authentication/security storage. Generic optional-storage
categories are future-facing; no analytics integration was identified in the
inspected application source. Do not remove that disclosure until real
integrations enforce both acceptance and rejection.

Source/dependency inspection identified:

| Storage | Owner / purpose | Boundary |
| --- | --- | --- |
| `csrf-token` cookie | Configured `@csrf-armor/nuxt` module; CSRF protection | Verify actual response attributes and lifecycle in deployment |
| `nuxt-color-mode` localStorage | Nuxt color mode; selected display theme | An explicit preference, not an authentication token |
| `tulasi:landing-welcome:v1` sessionStorage | This feature; tab-scoped welcome dismissal | Does not authorize future fullscreen requests |
| `tulasi:optional-storage-choice:v1` sessionStorage | This feature; optional-storage preference for later integration | Records a choice only; no tracking enforcement |
| Unknown gateway/SSO storage | Deployment access gateway, if configured | Not implemented or controlled by this repository |
| Unknown embedded-site storage/tracking | The immediately loaded `https://tulasi.network` iframe | Cross-origin behavior is not governed by this dialog |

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
before consent; a later rejection cannot undo requests already made. That
preview-gating change requires an explicit decision and is not implemented here.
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
