<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

const route = useRoute();

const items = computed<NavigationMenuItem[]>(() => [
    {
        label: "News",
        to: "/docs/getting-started",
        active: route.path.startsWith("/docs/getting-started")
    },
    {
        label: "Media",
        to: "/docs/components",
        active: route.path.startsWith("/docs/components")
    },
    {
        label: "Network",
        to: "https://go.nuxt.com/figma-ui",
        target: "_blank"
    }
    // {
    //     label: "Releases",
    //     to: "https://github.com/nuxt/ui/releases",
    //     target: "_blank"
    // }
]);
</script>

<template>
    <UHeader>
        <template #left>
            <NuxtLink
                to="/"
                class="focus-visible:outline-3 outline-primary/25 rounded-md p-1 -ms-1"
            >
                <AppLogo class="shrink-0 text-[1.75rem]" />
            </NuxtLink>

            <!-- <TemplateMenu /> -->
        </template>

        <UNavigationMenu :items="items" />

        <template #body>
            <UNavigationMenu :items="items" orientation="vertical" class="-mx-2.5" />
        </template>

        <template #right>
            <slot name="display" />

            <UColorModeButton />

            <UButton
                to="https://github.com/nuxt-ui-templates/starter"
                target="_blank"
                icon="i-simple-icons-github"
                aria-label="GitHub"
                color="neutral"
                variant="ghost"
            />

            <UButton
                to="https://nuxt.com"
                target="_blank"
                :ui="daisy('btn btn-secondary')"
                aria-label="Nuxt"
                color="neutral"
                variant="ghost"
            >
                Refresh
            </UButton>
        </template>
    </UHeader>
</template>
