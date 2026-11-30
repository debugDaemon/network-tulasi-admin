<script setup lang="ts">
// Signed-in users only; guests are redirected to the landing page (middleware/auth.ts).
definePageMeta({
    middleware: "auth"
});
</script>

<template>
    <h1>
        <!-- Placeholder page. Users land here after a successful GitHub sign-in (callbackURL in stores/auth.ts). -->
        Welcome to the Home Page
    </h1>
</template>
