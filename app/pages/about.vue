<template>
    <div class="text-center">
        <!-- Placeholder About page. The button shows how daisy() (utils/daisy.ts) styles a Nuxt UI component with daisyUI classes. -->
        <h1>About Page</h1>
        <p>This is the about page of the application.</p>

        <UButton :ui="daisy('btn btn-primary')">
            Contact us <Icon name="tabler:map" size="24" />
        </UButton>
    </div>
</template>
