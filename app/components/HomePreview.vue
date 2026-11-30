<script lang="ts">
// The states the preview's status bar can show
export type PreviewStatus = "Live" | "Down" | "Init";
</script>

<script setup lang="ts">
// A framed, scaled-down live preview of the public site (an iframe) with a status bar above it.
const props = withDefaults(defineProps<{
    // Site status shown in the bar; also decides the frame's tint colour
    status?: PreviewStatus;
    // Number of users shown in the bar
    users?: number;
    // Page loaded inside the iframe
    src?: string;
    // Address text shown in the bar (display only)
    url?: string;
}>(), {
    status: "Live",
    users: 10,
    src: "https://tulasi.network",
    url: "tulasi.network"
});

// daisyUI `status` dot colour for each state; "Live" also pulses.
const statusDotClass: Record<PreviewStatus, string> = {
    Live: "status-success animate-pulse",
    Down: "status-error",
    Init: "status-warning"
};

// Below 1024px wide, the iframe is drawn at a fixed 1024x576 and shrunk with a CSS transform (see the styles below),
// so the embedded site shows its desktop layout instead of its mobile one. `previewScale` is that shrink factor.
const previewViewport = ref<HTMLElement | null>(null);
const previewScale = ref(1);
let resizeObserver: ResizeObserver | undefined;

// Runs only in the browser (ResizeObserver does not exist during server rendering).
onMounted(() => {
    if (!previewViewport.value) {
        return;
    }
    // Recalculate the scale whenever the preview box changes size; never enlarge past 100%.
    resizeObserver = new ResizeObserver(([entry]) => {
        if (entry) {
            previewScale.value = Math.min(entry.contentRect.width / 1024, 1);
        }
    });
    resizeObserver.observe(previewViewport.value);
});

// Stop watching when the component is removed, to avoid leaking the observer.
onBeforeUnmount(() => resizeObserver?.disconnect());
</script>

<template>
    <!-- stage: the space the preview may use; panel: the tinted glass frame; legend: the status bar;
         viewport: the 16:9 box holding the iframe. The data-* attributes are the hooks for the styles below. -->
    <div data-preview-stage>
        <div data-preview-panel :data-status="props.status">
            <div data-preview-legend>
                <span class="inline-flex items-center gap-2">
                    <span class="status status-md" :class="statusDotClass[props.status]" aria-hidden="true" />
                    <span class="font-semibold font-mono"><span class="max-sm:sr-only">STATUS: </span>{{ props.status }}</span>
                </span>
                <span data-preview-url class="font-semibold font-mono">URL: {{ props.url }}</span>
                <span class="font-semibold font-mono">USERS: {{ props.users }}</span>
            </div>
            <!-- <USkeleton class="border border-gray-500 h-full w-full" /> -->
            <div ref="previewViewport" data-preview-viewport :style="{ '--preview-scale': previewScale }">
                <iframe class="block h-full w-full" :src="props.src" title="Production Page" />
            </div>
        </div>
    </div>
</template>

<style scoped lang="scss">
// Bound the space available to the frame and its internal toolbar.
[data-preview-stage] {
    container-type: size;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
}

// Fit the preview and toolbar inside a translucent, cloudy glass frame tinted by status.
// Width = the largest 16:9 frame that fits both the stage's width (100cqw) and height (100cqh).
// 46px and 18px are the frame's own vertical and horizontal extras: padding, borders and the status bar.
[data-preview-panel] {
    flex: none;
    width: min(100cqw, calc((100cqh - 46px) * 16 / 9 + 18px));
    padding: 8px;
    border: 1px solid var(--preview-tint-border);
    border-radius: 0.75rem;
    background: linear-gradient(135deg, var(--preview-tint-strong), var(--preview-tint-soft));
    backdrop-filter: blur(16px);
}

// Live: soft cloudy green.
[data-preview-panel][data-status="Live"] {
    --preview-tint-strong: rgb(74 222 128 / 32%);
    --preview-tint-soft: rgb(187 247 208 / 20%);
    --preview-tint-border: rgb(74 222 128 / 45%);
}

// Down: soft cloudy red.
[data-preview-panel][data-status="Down"] {
    --preview-tint-strong: rgb(248 113 113 / 32%);
    --preview-tint-soft: rgb(254 202 202 / 20%);
    --preview-tint-border: rgb(248 113 113 / 45%);
}

// Init: soft cloudy yellow.
[data-preview-panel][data-status="Init"] {
    --preview-tint-strong: rgb(250 204 21 / 32%);
    --preview-tint-soft: rgb(254 240 138 / 20%);
    --preview-tint-border: rgb(250 204 21 / 45%);
}

// Live in dark mode: deeper green so the frame doesn't glow against dark surfaces.
:global(.dark) [data-preview-panel][data-status="Live"] {
    --preview-tint-strong: rgb(22 163 74 / 30%);
    --preview-tint-soft: rgb(20 83 45 / 22%);
    --preview-tint-border: rgb(34 197 94 / 40%);
}

// Down in dark mode: deeper red.
:global(.dark) [data-preview-panel][data-status="Down"] {
    --preview-tint-strong: rgb(220 38 38 / 30%);
    --preview-tint-soft: rgb(127 29 29 / 22%);
    --preview-tint-border: rgb(239 68 68 / 40%);
}

// Init in dark mode: deeper amber.
:global(.dark) [data-preview-panel][data-status="Init"] {
    --preview-tint-strong: rgb(202 138 4 / 30%);
    --preview-tint-soft: rgb(113 63 18 / 22%);
    --preview-tint-border: rgb(234 179 8 / 40%);
}

// Keep the embedded viewport itself at 16:9, independent of frame decoration.
[data-preview-viewport] {
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: 0.375rem;
}

// Keep all labels inside the taller top band, with the URL truly centered.
[data-preview-legend] {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 8px;
    padding-bottom: 8px;
    font-size: 14px;
    line-height: 20px;
    white-space: nowrap;
    color: var(--ui-text);
}

// Emphasize the centered address without making it a navigation control.
[data-preview-url] {
    font-weight: 500;
}

// Align the user count with the right edge of the preview.
[data-preview-legend] > :last-child {
    text-align: right;
}

@media (min-width: 1024px) {
    // Keep any unused fitting space on the left, never between the panel and right edge.
    [data-preview-stage] {
        justify-content: flex-end;
    }

    // Open the frame on the right so the iframe is flush with the screen edge; only the left side adds width (8px padding + 1px border).
    [data-preview-panel] {
        width: min(100cqw, calc((100cqh - 46px) * 16 / 9 + 9px));
        padding-right: 0;
        border-right: 0;
    }

    // Square the right corners where frame and iframe meet the screen edge.
    [data-preview-panel],
    [data-preview-viewport] {
        border-top-right-radius: 0;
        border-bottom-right-radius: 0;
    }

    // Inset the user count from the screen edge, mirroring the frame's left padding.
    [data-preview-legend] {
        padding-right: 8px;
    }
}

@media (max-width: 1023px) {
    // Render the site at a desktop size, then shrink it to fit (scale is computed in the script above).
    iframe {
        width: 1024px;
        max-width: none;
        height: 576px;
        transform: scale(var(--preview-scale));
        transform-origin: top left;
    }
}

@media (max-width: 479px) and (max-height: 600px) {
    // Keep the toolbar readable when height constraints make the iframe narrow.
    [data-preview-panel] {
        width: 100cqw;
    }

    // Center the height-limited 16:9 iframe beneath the full-width toolbar.
    [data-preview-viewport] {
        width: min(100%, calc((100cqh - 46px) * 16 / 9));
        margin-inline: auto;
    }
}

@media (min-width: 480px) and (max-width: 1023px) {
    // Let width determine the preview's height instead of squeezing it into the remaining viewport.
    [data-preview-stage] {
        container-type: normal;
        height: auto;
    }

    [data-preview-panel] {
        width: 100%;
    }
}
</style>
