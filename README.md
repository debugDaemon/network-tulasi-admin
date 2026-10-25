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

## Renovate integration

Install [Renovate GitHub app](https://github.com/apps/renovate/installations/select_target) on your repository and you are good to go.
