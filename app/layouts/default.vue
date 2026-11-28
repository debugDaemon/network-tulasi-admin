<script setup lang="ts">
const route = useRoute();
const fitViewport = computed(() => route.meta.fitViewport === true);
const isLanding = computed(() => route.path === "/");
</script>

<template>
    <LandingDisplayControls
        :key="isLanding ? 'landing' : 'other'"
        :active="isLanding"
    >
        <template #pending>
            <slot />
        </template>
        <template #default="{ openPreferences, toggleFullscreen, supported, isFullscreen, pending }">
            <div :data-fit-viewport="fitViewport || undefined">
                <Header>
                    <template v-if="isLanding" #display>
                        <UButton
                            class="hidden sm:inline-flex"
                            icon="i-lucide-shield-check"
                            aria-label="Privacy preferences"
                            title="Privacy preferences"
                            color="neutral"
                            variant="ghost"
                            @click="openPreferences"
                        />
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
    height: 100vh;
    height: 100dvh;
    overflow: hidden;

    // Preserve the header, footer and separator heights while main uses the rest.
    > :deep(header),
    > :deep(footer),
    > :deep([role="separator"]) {
        flex-shrink: 0;
    }

    @media (max-height: 720px) {
        // Arrange footer content in a compact row in short windows.
        > :deep(footer [data-slot="container"]) {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 0.5rem;
            padding-block: 0.5rem;
        }

        // Remove stacked-footer spacing from the compact row.
        > :deep(footer [data-slot="left"]),
        > :deep(footer [data-slot="center"]) {
            margin-top: 0;
        }

        // Keep the copyright before the footer's right-hand actions.
        > :deep(footer [data-slot="left"]) {
            order: -1;
        }
    }
}
</style>
