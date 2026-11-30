<script setup lang="ts">
import type { DropdownMenuItem, NavigationMenuItem } from "@nuxt/ui";

const route = useRoute();
// Pinia store with the signed-in user and the login/logout actions (stores/auth.ts)
const authStore = useAuthStore();

// The avatar button hides the user's name on small screens; this menu still shows their name and email,
// followed by Log out. Each inner array is a group, with a separator between groups.
const accountItems = computed<DropdownMenuItem[][]>(() => {
    const user = authStore.user;
    if (!user) {
        return [];
    }

    return [
        [{
            type: "label",
            label: user.name,
            description: user.email,
            avatar: { src: user.image ?? undefined, alt: user.name }
        }],
        [{
            label: "Log out",
            icon: "i-lucide-log-out",
            color: "error",
            onSelect: authStore.logout
        }]
    ];
});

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

            <!-- Signed in: the GitHub avatar and name (name and chevron hidden below the `sm` breakpoint) open the
                 account menu. A button keeps the trigger keyboard accessible; it spins while logging out. -->
            <UDropdownMenu
                v-if="authStore.user"
                :items="accountItems"
                :content="{ align: 'end' }"
                :ui="{ content: 'min-w-56' }"
            >
                <UButton
                    :label="authStore.user.name"
                    :avatar="{ src: authStore.user.image ?? undefined, alt: authStore.user.name }"
                    :aria-label="`Account menu for ${authStore.user.name}`"
                    trailing-icon="i-lucide-chevron-down"
                    color="neutral"
                    variant="ghost"
                    :loading="authStore.loggingOut"
                    class="data-[state=open]:bg-elevated"
                    :ui="{ label: 'hidden sm:block max-w-40', trailingIcon: 'hidden sm:inline-flex' }"
                />
            </UDropdownMenu>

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
