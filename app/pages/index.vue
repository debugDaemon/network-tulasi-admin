<script setup lang="ts">
definePageMeta({
    fitViewport: true
});
const landingEntered = useState("landing-welcome-dismissed", () => false);
</script>

<template>
    <div v-if="landingEntered" class="h-full min-h-0 py-2">
        <UPageHero
            as="section"
            data-home-hero
            orientation="horizontal"
            class="h-full min-h-0 overflow-hidden"
            :ui="{
                container: 'h-full min-h-0 max-w-none grid grid-rows-[auto_minmax(0,1fr)] gap-3 py-3 sm:gap-4 sm:py-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:grid-rows-1 lg:gap-6 lg:py-6',
                wrapper: 'min-w-0 text-center lg:text-left',
                title: 'text-2xl sm:text-3xl lg:text-4xl',
                description: 'mt-2 text-sm sm:text-base sm:leading-normal',
                footer: 'mt-3',
                links: 'justify-center gap-2 lg:justify-start',
            }"
            :links="[{
                label: 'Login',
                to: 'https://ui.nuxt.com/docs/getting-started/installation/nuxt',
                target: '_blank',
                trailingIcon: 'i-lucide-arrow-right',
                size: 'xl',
            }, {
                label: 'Authenticate',
                to: 'https://github.com/nuxt-ui-templates/starter',
                target: '_blank',
                icon: 'i-simple-icons-github',
                size: 'xl',
                color: 'neutral',
                variant: 'subtle',
            }]"
        >
            <template #title>
                Tulasi News Broadcasting Network
            </template>

            <template #description>
                <p>A production-ready starter template powered by Nuxt UI. Build beautiful, accessible, and performant applications in minutes, not hours.</p>
            </template>

            <HomePreview status="Live" :users="10" />
        </UPageHero>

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

        // Keep the title readable without consuming the available preview height.
        :deep([data-slot="title"]) {
            font-size: 1.25rem;
            line-height: 1.2;
        }

        // Compact the description in short viewports.
        :deep([data-slot="description"]) {
            font-size: 0.75rem;
            line-height: 1.25;
        }

        // Bring the hero actions closer to the description.
        :deep([data-slot="footer"]) {
            margin-top: 0.5rem;
        }
    }

    @media (max-width: 1023px) {
        // Stack the iframe below the text and actions, including mobile landscape.
        :deep([data-slot="container"]) {
            grid-template-columns: minmax(0, 1fr);
            grid-template-rows: auto minmax(0, 1fr);
        }

        :deep([data-slot="wrapper"]) {
            width: 100%;
            max-width: 40rem;
            margin-inline: auto;
        }
    }

    @media (max-width: 639px) {
        :deep([data-slot="container"]) {
            padding-top: 2rem;
        }
    }
}
</style>
