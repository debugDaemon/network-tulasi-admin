<script setup lang="ts">
import type { NavigationMenuItem } from "@nuxt/ui";

const route = useRoute();
// Pinia store with the signed-in user and the login action (stores/auth.ts)
const authStore = useAuthStore();

// Navigation links. `computed` re-evaluates `active` whenever the route changes, so the current link stays highlighted.
// The link targets are placeholders left from the Nuxt UI starter template; this app has no such pages yet.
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
        <!-- Left: logo linking to the landing page -->
        <template #left>
            <NuxtLink
                to="/"
                class="focus-visible:outline-3 outline-primary/25 rounded-md p-1 -ms-1"
            >
                <AppLogo class="shrink-0 text-[1.75rem]" />
            </NuxtLink>

            <!-- <TemplateMenu /> -->
        </template>

        <!-- Centre: horizontal menu on wide screens -->
        <UNavigationMenu :items="items" />

        <!-- Body: the same links stacked vertically in the mobile menu (opened with the hamburger button) -->
        <template #body>
            <UNavigationMenu :items="items" orientation="vertical" class="-mx-2.5" />
        </template>

        <template #right>
            <!-- Extra buttons the layout passes in (privacy and fullscreen buttons on the landing page) -->
            <slot name="display" />

            <!-- Light/dark mode switch -->
            <UColorModeButton />

            <!-- Signed in: show the user's GitHub avatar and name (the name is hidden below the `sm` breakpoint) -->
            <UUser
                v-if="authStore.user"
                :name="authStore.user.name"
                :avatar="{ src: authStore.user.image ?? undefined, alt: authStore.user.name }"
                :ui="{ wrapper: 'hidden sm:block' }"
            />

            <!-- Signed out: start GitHub sign-in; shows a spinner while redirecting -->
            <UButton
                v-else
                label="Login"
                icon="i-simple-icons-github"
                color="neutral"
                variant="subtle"
                :loading="authStore.loading"
                @click="authStore.login"
            />
        </template>
    </UHeader>
</template>
