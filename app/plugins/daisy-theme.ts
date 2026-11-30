// Nuxt UI toggles only "light" | "dark"; map them to daisyUI theme names
const daisyThemes = {
    light: "light",
    dark: "black"
} as const;

// Sets <html data-theme="..."> so daisyUI follows Nuxt's light/dark mode. Because the value is computed,
// it updates as soon as the mode changes. Anything unexpected falls back to the dark theme.
export default defineNuxtPlugin(() => {
    const colorMode = useColorMode();

    useHead({
        htmlAttrs: {
            "data-theme": computed(() => daisyThemes[colorMode.value as keyof typeof daisyThemes] ?? daisyThemes.dark)
        }
    });
});
