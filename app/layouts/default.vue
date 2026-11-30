<script setup lang="ts">
// The layout used by every page: header, page content, separator and footer.
const route = useRoute();
// Pages opt in with `definePageMeta({ fitViewport: true })` to fill exactly one screen with no page scroll.
const fitViewport = computed(() => route.meta.fitViewport === true);
const isLanding = computed(() => route.path === "/");

// In the template, LandingDisplayControls shows the privacy dialog on the landing page and provides the
// fullscreen controls. Its `key` makes Vue rebuild it when moving between the landing page and any other
// page, so its cleanup (e.g. leaving fullscreen) runs.
</script>

<template>
    <LandingDisplayControls
        :key="isLanding ? 'landing' : 'other'"
        :active="isLanding"
    >
        <!-- Before the dialog is answered: the page alone, without header or footer -->
        <template #pending>
            <slot />
        </template>
        <!-- Normal view. The slot props are the controls exposed by LandingDisplayControls. -->
        <template #default="{ openPreferences, toggleFullscreen, supported, isFullscreen, pending }">
            <!-- `|| undefined` removes the attribute entirely when false, so the styles below don't apply -->
            <div :data-fit-viewport="fitViewport || undefined">
                <Header>
                    <!-- Landing-page-only header buttons (hidden on phones) -->
                    <template v-if="isLanding" #display>
                        <!-- Reopen the privacy dialog -->
                        <UButton
                            class="hidden sm:inline-flex"
                            icon="i-lucide-shield-check"
                            aria-label="Privacy preferences"
                            title="Privacy preferences"
                            color="neutral"
                            variant="ghost"
                            @click="openPreferences"
                        />
                        <!-- Toggle fullscreen. Disabled while a switch is in progress, or when the browser
                             can't go fullscreen (but still enabled to exit if already fullscreen). -->
                        <UButton
                            class="hidden sm:inline-flex"
                            :icon="isFullscreen ? 'i-lucide-minimize' : 'i-lucide-maximize'"
                            :aria-label="isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
                            :title="supported ? (isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen') : 'Fullscreen is unavailable in this browser'"
                            :disabled="(!supported && !isFullscreen) || pending"
                            color="neutral"
                            variant="ghost"
                            @click="toggleFullscreen"
                        />
                    </template>
                </Header>

                <!-- The current page is rendered here. In fit-viewport mode it takes the leftover height. -->
                <UMain :class="fitViewport ? 'min-h-0 flex-1 overflow-hidden' : undefined">
                    <slot />
                </UMain>
                <USeparator icon="i-simple-icons-nuxtdotjs" />

                <Footer />
            </div>
        </template>
    </LandingDisplayControls>
</template>

<style scoped lang="scss">
// Fit opted-in routes to the current viewport without affecting other pages.
[data-fit-viewport="true"] {
    display: flex;
    flex-direction: column;
    // 100dvh follows mobile browser toolbars; 100vh is the fallback for browsers that don't support it.
    height: 100vh;
    height: 100dvh;
    overflow: hidden;

    // Preserve the header, footer and separator heights while main uses the rest.
    > :deep(header),
    > :deep(footer),
    > :deep([role="separator"]) {
        flex-shrink: 0;
    }

    // Between phone and desktop widths, let the page grow taller than the screen and scroll normally.
    @media (min-width: 480px) and (max-width: 1023px) {
        height: auto;
        min-height: 100vh;
        min-height: 100dvh;
        overflow: visible;

        > :deep(main) {
            flex: 1 0 auto;
            overflow: visible;
        }
    }

    @media (max-height: 720px) {
        // Tighten the footer row in short windows.
        > :deep(footer [data-slot="container"]) {
            gap: 0.5rem;
            padding-block: 0.5rem;
        }
    }
}
</style>
