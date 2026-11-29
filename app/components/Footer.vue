<template>
    <UFooter
        :ui="{
            container: 'flex items-center justify-between gap-2 py-3',
            left: 'order-first mt-0 justify-start',
            center: 'hidden lg:flex',
        }"
    >
        <template #left>
            <p class="text-sm text-muted">
                Built with Nuxt UI • © {{ new Date().getFullYear() }}
            </p>
        </template>

        <template #right>
            <UButton
                to="https://github.com/nuxt-ui-templates/starter"
                target="_blank"
                icon="i-simple-icons-github"
                aria-label="GitHub"
                color="neutral"
                variant="ghost"
            />
        </template>
    </UFooter>
</template>
