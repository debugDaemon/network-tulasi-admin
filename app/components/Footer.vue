<template>
    <!-- Site footer: copyright on the left, GitHub link on the right. The `ui` prop overrides UFooter's default
         layout classes so both sides sit on one row; the centre slot only shows on large screens. -->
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
            <!-- Still points at the Nuxt UI starter template's repository -->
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
