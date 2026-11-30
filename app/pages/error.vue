<script setup lang="ts">
// Better Auth sends users here when GitHub sign-in fails, as /error?error=<code>.
// The page explains what went wrong and offers to retry.
const route = useRoute();
const authStore = useAuthStore();

// Only well-formed codes are shown back to the user; the table in describeAuthError decides all other text.
const code = computed(() => {
    const value = Array.isArray(route.query.error) ? route.query.error[0] : route.query.error;
    return value && /^\w{1,64}$/.test(value) ? value : undefined;
});
const message = computed(() => describeAuthError(code.value));

// Use the error title as the browser tab title, and keep this page out of search engines.
useSeoMeta({
    title: () => message.value.title,
    robots: "noindex, nofollow"
});
</script>

<template>
    <section class="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-16">
        <!-- daisyUI alert. The `daisy` class restores daisyUI's colours inside the Nuxt UI scope (see main.css). -->
        <div
            role="alert"
            class="daisy alert alert-vertical sm:alert-horizontal"
            :class="message.tone === 'warning' ? 'alert-warning' : 'alert-error'"
        >
            <UIcon :name="message.icon" class="size-6 shrink-0" />
            <div>
                <h1 class="font-bold">
                    {{ message.title }}
                </h1>
                <p class="text-sm">
                    {{ message.description }}
                </p>
            </div>
        </div>

        <div class="flex flex-wrap justify-center gap-3">
            <UButton
                icon="i-lucide-refresh-cw"
                :loading="authStore.loading"
                :ui="daisy('btn btn-neutral')"
                @click="authStore.login"
            >
                Try again with GitHub
            </UButton>
            <UButton icon="i-lucide-house" to="/" :ui="daisy('btn btn-ghost')">
                Back to home
            </UButton>
        </div>

        <!-- The raw code helps when reporting the problem -->
        <p v-if="code" class="text-center text-xs opacity-60">
            Error code: {{ code }}
        </p>
    </section>
</template>
