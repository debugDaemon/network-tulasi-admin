<script setup>
// Root component: every page is rendered inside this file.

// Tags added to <head> on every page
useHead({
    meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1" }
    ],
    link: [
        { rel: "icon", href: "/favicon.ico" }
    ],
    htmlAttrs: {
        lang: "en"
    }
});

// Default title, description and social-share preview (still the Nuxt starter template's text). Pages can override these.
const title = "Nuxt Starter Template";
const description = "A production-ready starter template powered by Nuxt UI. Build beautiful, accessible, and performant applications in minutes, not hours.";

useSeoMeta({
    title,
    description,
    ogTitle: title,
    ogDescription: description,
    ogImage: "https://ui.nuxt.com/assets/templates/nuxt/starter-light.png",
    twitterCard: "summary_large_image"
});
</script>

<template>
    <!-- main.css gives everything inside #nuxt-ui-scope Nuxt UI's colours instead of daisyUI's. -->
    <div id="nuxt-ui-scope">
        <!-- UApp provides toasts, tooltips, etc. `portal` places overlays (modals, dropdowns, toasts)
             inside the scope rather than at the end of <body>, so they get the same colours. -->
        <UApp portal="#nuxt-ui-scope">
            <!-- NuxtLayout picks the layout (layouts/default.vue); NuxtPage renders the page for the current URL. -->
            <NuxtLayout>
                <NuxtPage />
            </NuxtLayout>
        </UApp>
    </div>
</template>
