export type DaisyUI = Readonly<Record<string, () => string>>;

// Templates call daisy() on every render. Returning the same frozen object for the same classes keeps the `ui`
// prop's identity stable, so Vue skips re-rendering the child component when nothing else changed.
// The cache is shared across SSR requests, so it is a bounded LRU in case class strings are ever built dynamically.
const cacheLimit = 256;
const cache = new Map<string, DaisyUI>();

// Builds a Nuxt UI `ui` prop that replaces a component's slot classes with daisyUI ones.
// Accepts a string for single-slot components (`base`) or a slot-to-classes map.
// The `daisy` class restores daisyUI's semantic colors inside the Nuxt UI scope (see main.css).
export function daisy(slots: string | Record<string, string>): DaisyUI {
    const map = typeof slots === "string" ? { base: slots } : slots;
    const key = JSON.stringify(map);

    let ui = cache.get(key);
    if (ui) {
        // Re-insert so the entry becomes the most recently used.
        cache.delete(key);
    } else {
        ui = Object.freeze(Object.fromEntries(
            Object.entries(map).map(([slot, classes]) => [slot, () => `daisy ${classes}`])
        ));
        if (cache.size >= cacheLimit) {
            const oldest = cache.keys().next();
            if (!oldest.done) {
                cache.delete(oldest.value);
            }
        }
    }
    cache.set(key, ui);
    return ui;
}
