<script setup lang="ts">
// Landing page ("/"): a hero with the title, sign-in buttons and a live preview of the public site.

// Tells layouts/default.vue to fit this page into exactly one screen height.
definePageMeta({
    fitViewport: true
});
// Shared with LandingDisplayControls.vue: becomes true once the visitor answers the privacy dialog.
// Until then nothing is rendered, so the preview iframe does not load the live site.
const landingEntered = useState("landing-welcome-dismissed", () => false);
const authStore = useAuthStore();
</script>

<template>
    <div v-if="landingEntered" data-home-shell class="h-full min-h-0 py-2">
        <!-- Decorative blue glow behind the top of the hero; hidden from screen readers -->
        <div aria-hidden="true" data-home-hero-gradient />

        <!-- Text and buttons on one side, preview on the other. `ui` sets the grid: stacked rows on small screens,
             two columns (text 2/5, preview 3/5) from the `lg` breakpoint.
             Buttons: "Login" still points at the Nuxt UI docs (placeholder); "Authenticate" starts GitHub sign-in. -->
        <UPageHero
            as="section"
            data-home-hero
            orientation="horizontal"
            class="relative z-1 h-full min-h-0 overflow-hidden"
            :ui="{
                container: 'h-full min-h-0 max-w-none grid grid-rows-[auto_minmax(0,1fr)] gap-3 py-3 sm:gap-4 sm:py-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:grid-rows-1 lg:gap-6 lg:py-6',
                wrapper: 'min-w-0 text-center lg:text-left',
                title: 'text-[1.75rem]/9 sm:text-3xl lg:text-4xl',
                description: 'mt-3 text-base sm:mt-4 sm:text-base sm:leading-normal',
                footer: 'mt-6 sm:mt-8',
                links: 'justify-center gap-2 lg:justify-start',
            }"
            :links="[{
                label: 'Login',
                class: 'home-login-cta',
                to: 'https://ui.nuxt.com/docs/getting-started/installation/nuxt',
                target: '_blank',
                trailingIcon: 'i-lucide-arrow-right',
                size: 'xl',
            }, {
                label: 'Authenticate',
                icon: 'i-simple-icons-github',
                size: 'xl',
                color: 'neutral',
                variant: 'subtle',
                loading: authStore.loading,
                onClick: authStore.login,
            }]"
        >
            <template #title>
                Tulasi News Broadcasting Network
            </template>

            <template #description>
                <p>A production-ready starter template powered by Nuxt UI. Build beautiful, accessible, and performant applications in minutes, not hours.</p>
            </template>

            <!-- Status and user count are hard-coded for now -->
            <HomePreview status="Live" :users="10" />
        </UPageHero>

        <!-- Unused sections from the starter template, kept for reference -->
        <!-- <UPageSection
            id="features"
            title="Everything you need to build modern Nuxt apps"
            description="Start with a solid foundation. This template includes all the essentials for building production-ready applications with Nuxt UI's powerful component system."
            :features="[{
                icon: 'i-lucide-rocket',
                title: 'Production-ready from day one',
                description: 'Pre-configured with TypeScript, ESLint, Tailwind CSS, and all the best practices. Focus on building features, not setting up tooling.',
            }, {
                icon: 'i-lucide-palette',
                title: 'Beautiful by default',
                description: 'Leveraging Nuxt UI\'s design system with automatic dark mode, consistent spacing, and polished components that look great out of the box.',
            }, {
                icon: 'i-lucide-zap',
                title: 'Lightning fast',
                description: 'Optimized for performance with SSR/SSG support, automatic code splitting, and edge-ready deployment. Your users will love the speed.',
            }, {
                icon: 'i-lucide-blocks',
                title: '100+ components included',
                description: 'Access Nuxt UI\'s comprehensive component library. From forms to navigation, everything is accessible, responsive, and customizable.',
            }, {
                icon: 'i-lucide-code-2',
                title: 'Developer experience first',
                description: 'Auto-imports, hot module replacement, and TypeScript support. Write less boilerplate and ship more features.',
            }, {
                icon: 'i-lucide-shield-check',
                title: 'Built for scale',
                description: 'Enterprise-ready architecture with proper error handling, SEO optimization, and security best practices built-in.',
            }]"
        />

        <UPageSection>
            <UPageCTA
                title="Ready to build your next Nuxt app?"
                description="Join thousands of developers building with Nuxt and Nuxt UI. Get this template and start shipping today."
                variant="subtle"
                :links="[{
                    label: 'Start building',
                    to: 'https://ui.nuxt.com/docs/getting-started/installation/nuxt',
                    target: '_blank',
                    trailingIcon: 'i-lucide-arrow-right',
                    color: 'neutral',
                }, {
                    label: 'View on GitHub',
                    to: 'https://github.com/nuxt-ui-templates/starter',
                    target: '_blank',
                    icon: 'i-simple-icons-github',
                    color: 'neutral',
                    variant: 'outline',
                }]"
            />
        </UPageSection> -->
    </div>
</template>

<style scoped lang="scss">
// `isolation: isolate` keeps the gradient's z-index contained inside this page.
[data-home-shell] {
    position: relative;
    isolation: isolate;
    --home-strip-color: var(--color-tulasi);
    --home-strip-gradient: linear-gradient(90deg, transparent 0%, var(--home-strip-color) 50%, transparent 100%);
    --home-cta-gradient: radial-gradient(ellipse 85% 140% at 100% 50%, var(--home-strip-color), transparent);
    --home-cta-overlay: transparent;

    @media (min-width: 480px) and (max-width: 1023px) {
        height: auto;
    }
}

// Soft blue glow at the top of the page, under the hero content (z-index 0 vs the hero's z-1).
[data-home-hero-gradient] {
    position: absolute;
    inset-inline: 0;
    top: 0;
    height: min(58vh, 30rem);
    pointer-events: none;
    z-index: 0;
    background:
        radial-gradient(120% 82% at 50% 0%, rgb(14 165 233 / 30%) 0%, rgb(56 189 248 / 16%) 52%, transparent 100%),
        linear-gradient(180deg, rgb(59 130 246 / 14%) 0%, transparent 70%);

    // Edge strip along the header seam: brightest at the center, fading out toward both sides.
    &::before {
        content: "";
        position: absolute;
        inset-inline: 0;
        top: 0;
        height: 2px;
        background: var(--home-strip-gradient);
    }
}

// Dimmer glow and a lighter strip in dark mode
.dark [data-home-shell] {
    --home-strip-color: rgb(96 165 250);
    --home-cta-overlay: color-mix(in srgb, var(--color-tulasi-deep) 35%, transparent);
}

.dark [data-home-hero-gradient] {
    background:
        radial-gradient(120% 82% at 50% 0%, rgb(3 105 161 / 24%) 0%, rgb(14 116 144 / 14%) 52%, transparent 100%),
        linear-gradient(180deg, rgb(37 99 235 / 10%) 0%, transparent 70%);
}

[data-home-hero] {
    :deep([data-slot="links"] > .home-login-cta) {
        color: white;
        background-color: var(--color-tulasi-deep);
        background-image: linear-gradient(var(--home-cta-overlay), var(--home-cta-overlay)), var(--home-cta-gradient);

        &:hover {
            --home-cta-overlay: color-mix(in srgb, var(--color-tulasi-deep) 10%, transparent);
        }

        &:active {
            --home-cta-overlay: color-mix(in srgb, var(--color-tulasi-deep) 15%, transparent);
        }

        &:focus-visible {
            outline: 3px solid var(--color-tulasi);
            outline-offset: 2px;
        }
    }
}

.dark [data-home-hero] :deep([data-slot="links"] > .home-login-cta:hover) {
    --home-cta-overlay: color-mix(in srgb, var(--color-tulasi-deep) 40%, transparent);
}

.dark [data-home-hero] :deep([data-slot="links"] > .home-login-cta:active) {
    --home-cta-overlay: color-mix(in srgb, var(--color-tulasi-deep) 45%, transparent);
}

// Scope responsive hero adjustments to the home page.
[data-home-hero] {
    @media (min-width: 1024px) {
        // Match the header's left gutter while allowing the preview to reach the right edge.
        :deep([data-slot="container"]) {
            padding-left: max(2rem, calc((100% - var(--ui-container)) / 2 + 2rem));
            padding-right: 0;
        }
    }

    @media (max-height: 720px) {
        // Reduce grid spacing so short windows retain room for the preview.
        :deep([data-slot="container"]) {
            gap: 0.5rem;
            padding-block: 0.5rem;
        }

        // Tighten the text stack, keeping the description-to-actions gap at twice the title-to-description gap.
        :deep([data-slot="description"]) {
            margin-top: 0.5rem;
        }

        :deep([data-slot="footer"]) {
            margin-top: 1rem;
        }
    }

    @media (max-width: 1023px) {
        // Stack the iframe below the text and actions, including mobile landscape.
        // The preview row only takes the panel's natural height, so leftover space centers the whole group
        // instead of opening empty bands around the preview.
        :deep([data-slot="container"]) {
            container-type: inline-size;
            grid-template-columns: minmax(0, 1fr);
            grid-template-rows: auto minmax(0, max-content);
            align-content: center;
        }

        // Natural panel height at full width: 16:9 viewport plus the frame's 18px horizontal and 46px vertical chrome.
        :deep([data-preview-stage]) {
            contain-intrinsic-block-size: calc((100cqw - 18px) * 9 / 16 + 46px);
        }

        :deep([data-slot="wrapper"]) {
            width: 100%;
            max-width: 40rem;
            margin-inline: auto;
        }
    }

    @media (max-width: 1023px) and (min-height: 721px) {
        // Separate the actions from the preview by more than the description-to-actions gap.
        :deep([data-slot="container"]) {
            row-gap: 2.5rem;
        }
    }

    @media (max-width: 639px) and (min-height: 721px) {
        :deep([data-slot="container"]) {
            row-gap: 2rem;
        }
    }

    // Tablets and landscape phones: let the hero grow and scroll, with smaller text and spacing.
    @media (min-width: 480px) and (max-width: 1023px) {
        height: auto;
        overflow: visible;

        :deep([data-slot="container"]) {
            height: auto;
            grid-template-rows: auto auto;
            align-content: start;
            gap: 1.5rem;
            padding-block: 1.5rem;
        }

        :deep([data-slot="wrapper"]) {
            max-width: 36rem;
        }

        :deep([data-slot="title"]) {
            font-size: 1.5rem;
            line-height: 2rem;
        }

        :deep([data-slot="description"]) {
            margin-top: 0.75rem;
            font-size: 0.875rem;
            line-height: 1.375rem;
        }

        :deep([data-slot="footer"]) {
            margin-top: 1.25rem;
        }

        :deep([data-slot="links"] > a) {
            font-size: 0.875rem;
            line-height: 1.25rem;
        }

        :deep([data-slot="leadingIcon"]),
        :deep([data-slot="trailingIcon"]) {
            width: 1.25rem;
            height: 1.25rem;
        }
    }
}
</style>
