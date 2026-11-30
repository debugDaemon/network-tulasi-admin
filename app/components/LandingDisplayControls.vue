<script setup lang="ts">
// Wraps the whole layout. On the landing page ("/") it first shows a "Privacy & preferences" dialog and only
// reveals the page once the visitor answers it. It also owns the fullscreen logic and hands the controls
// (open the dialog again, toggle fullscreen) to the layout through slot props.

// `active` is true only on the landing page. When false, this component just renders its default slot.
const props = withDefaults(defineProps<{ active?: boolean }>(), { active: true });

// What gets saved in the preferences cookie
type LandingPreferences = {
    // Whether the visitor accepted or rejected optional storage
    choice: "accepted" | "rejected";
    // Whether to enter fullscreen when entering the site (the dialog's checkbox)
    fullscreen: boolean;
    // When the saved choice stops counting, in milliseconds since 1970 (Date.now() format)
    expiresAt: number;
};

// Cookies can be edited by anyone, so check the shape before trusting it. Expired values are treated as missing.
function validPreferences(value: unknown): value is LandingPreferences {
    return typeof value === "object" && value !== null
        && "choice" in value && (value.choice === "accepted" || value.choice === "rejected")
        && "fullscreen" in value && typeof value.fullscreen === "boolean"
        && "expiresAt" in value && typeof value.expiresAt === "number"
        && Number.isFinite(value.expiresAt) && value.expiresAt > Date.now();
}

// 180 days, in seconds (the unit useCookie's maxAge expects)
const preferenceMaxAge = 60 * 60 * 24 * 180;
// Readable on both server and browser. `secure` (HTTPS only) is turned off in dev, which runs on plain http.
// The "-v2" suffix means older cookies with a different shape are simply ignored.
const preferences = useCookie<unknown>("tulasi-landing-preferences-v2", {
    maxAge: preferenceMaxAge,
    sameSite: "lax",
    secure: !import.meta.dev,
    path: "/"
});
const savedPreferences = validPreferences(preferences.value) ? preferences.value : null;

// useState is shared, SSR-safe state: pages/index.vue reads the same "landing-welcome-dismissed" key
// and renders nothing until it becomes true.
const dismissed = useState("landing-welcome-dismissed", () => false);
// The choice made in this visit (or loaded from the cookie), shown as "Saved: ..." in the dialog
const privacyChoice = useState<"accepted" | "rejected" | null>("landing-optional-storage-choice", () => null);

// Returning visitors with a valid cookie skip the dialog.
if (savedPreferences) {
    dismissed.value = true;
    privacyChoice.value = savedPreferences.choice;
}
const toast = useToast();

// Whether the dialog is visible
const open = ref(props.active && !dismissed.value);
// Becomes true once the component runs in the browser. Until then (server render, or JavaScript disabled)
// the dialog's buttons stay disabled.
const ready = ref(false);
// Whether this browser lets the page go fullscreen
const supported = ref(false);
// The "Enter fullscreen" checkbox; defaults to the saved preference, or on
const enterFullscreen = ref(savedPreferences?.fullscreen ?? true);
// Whether the page is fullscreen right now
const isFullscreen = ref(false);
// True while a fullscreen change or a save is in progress; disables the buttons so they can't be double-clicked
const pending = ref(false);
// Unique id linking the checkbox to its "unavailable" hint for screen readers
const fullscreenHintId = useId();
// Set when the component is removed, so async work that finishes later knows not to touch it
let disposed = false;
// True only when this component turned fullscreen on, so it never exits fullscreen that something else started
let ownsFullscreen = false;

// Close the dialog and reveal the landing page.
function dismiss() {
    dismissed.value = true;
    open.value = false;
}

// Copy the browser's fullscreen state into `isFullscreen`. Also runs when the user leaves fullscreen with Esc.
function syncFullscreen() {
    isFullscreen.value = !!document.fullscreenElement;
    if (!isFullscreen.value) {
        ownsFullscreen = false;
    }
}

// Log the error and tell the user, without blocking them.
function reportFullscreenError(error: unknown) {
    console.warn("Unable to change the landing page fullscreen mode.", error);
    toast.add({
        title: "Fullscreen could not be changed",
        description: "You can keep browsing normally. Use your browser's fullscreen controls or try the fullscreen button again.",
        color: "error"
    });
}

// Leave fullscreen, but only if this component turned it on.
async function exitOwnedFullscreen() {
    if (!ownsFullscreen || document.fullscreenElement !== document.documentElement) {
        return;
    }
    try {
        await document.exitFullscreen();
    } catch (error) {
        reportFullscreenError(error);
    }
}

// Make the whole page fullscreen. Browsers only allow this right after a user click.
async function requestFullscreen() {
    if (!supported.value || pending.value || document.fullscreenElement) {
        return;
    }
    pending.value = true;
    try {
        // Keep this call before any await so the button's user activation is preserved.
        await document.documentElement.requestFullscreen();
        ownsFullscreen = document.fullscreenElement === document.documentElement;
        // If the visitor navigated away while the browser was switching, undo it.
        if (disposed) {
            await exitOwnedFullscreen();
        } else {
            syncFullscreen();
        }
    } catch (error) {
        reportFullscreenError(error);
    } finally {
        pending.value = false;
    }
}

// Handles both dialog buttons: save the answer in the cookie, enter fullscreen if asked, then reveal the page.
// `fullscreen` decides whether to go fullscreen now; the checkbox value is what gets saved either way.
async function savePrivacyChoice(choice: "accepted" | "rejected", fullscreen = enterFullscreen.value) {
    if (!ready.value || pending.value) {
        return;
    }
    // Start the fullscreen request first, before any await, while the click still counts as a user action.
    // It is awaited further down.
    const fullscreenRequest = fullscreen ? requestFullscreen() : undefined;
    privacyChoice.value = choice;
    try {
        // Assigning to the useCookie ref writes the cookie.
        preferences.value = {
            choice,
            fullscreen: enterFullscreen.value,
            expiresAt: Date.now() + preferenceMaxAge * 1000
        } satisfies LandingPreferences;
        // Wait for Vue to run the watcher that writes the cookie, then read document.cookie to check the browser
        // really kept it (cookies can be blocked by browser settings or extensions).
        await nextTick();
        const expectedCookie = `tulasi-landing-preferences-v2=${encodeURIComponent(JSON.stringify(preferences.value))}`;
        if (!document.cookie.split("; ").includes(expectedCookie)) {
            throw new Error("The browser did not retain the preferences cookie.");
        }
    } catch (error) {
        console.warn("Unable to save the optional storage preference.", error);
        toast.add({
            title: "Privacy preference could not be saved",
            description: "Your choice is available for this page session only. Browser storage may be blocked.",
            color: "warning"
        });
    }
    // Reveal the page only after the fullscreen switch has finished (or failed).
    await fullscreenRequest;
    if (!disposed) {
        dismiss();
    }
}

// Reopen the dialog (the shield button in the header).
function openPreferences() {
    open.value = true;
}

// Called when the dialog closes itself (X button, Esc, or a click outside). Treat that as
// "reject optional storage" and don't go fullscreen.
function updateOpen(value: boolean) {
    if (!value) {
        void savePrivacyChoice("rejected", false);
    }
}

// The fullscreen button in the header: enter fullscreen, or leave it if already fullscreen.
async function toggleFullscreen() {
    if (pending.value) {
        return;
    }
    if (!document.fullscreenElement) {
        await requestFullscreen();
        return;
    }
    pending.value = true;
    try {
        await document.exitFullscreen();
        syncFullscreen();
    } catch (error) {
        reportFullscreenError(error);
    } finally {
        pending.value = false;
    }
}

// Browser-only setup, skipped on other pages: detect fullscreen support, enable the dialog, and start
// listening for fullscreen changes (for example the user pressing Esc).
onMounted(() => {
    if (!props.active) {
        return;
    }
    supported.value = typeof document.documentElement.requestFullscreen === "function"
        && document.fullscreenEnabled === true;
    ready.value = true;
    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);

    open.value = !dismissed.value;
});

// Clean up when leaving the landing page, and exit fullscreen if this component started it.
onBeforeUnmount(() => {
    disposed = true;
    document.removeEventListener("fullscreenchange", syncFullscreen);
    if (props.active) {
        void exitOwnedFullscreen();
    }
});
</script>

<template>
    <!-- Other pages, or landing page after the dialog: render the real layout and pass the controls to it -->
    <slot
        v-if="!active || dismissed"
        :open-preferences="openPreferences"
        :toggle-fullscreen="toggleFullscreen"
        :supported="supported"
        :is-fullscreen="isFullscreen"
        :pending="pending"
    />
    <!-- Landing page before the dialog is answered: a plain full-height background with only the page
         (no header or footer). pages/index.vue renders nothing yet, so the live-site iframe doesn't load. -->
    <div v-else data-landing-entry class="min-h-dvh bg-default">
        <slot name="pending" />
    </div>
    <!-- Rendered in place (no portal), kept in the DOM when hidden and without animation, so the
         server-rendered HTML already contains the dialog, even with JavaScript disabled. -->
    <UModal
        v-if="active"
        :open="open"
        :portal="false"
        :unmount-on-hide="false"
        :transition="false"
        title="Privacy & preferences"
        description="Choose your optional-storage and display preferences."
        :dismissible="ready && !pending"
        :ui="{
            content: 'max-w-md lg:max-w-xl',
            header: 'p-4 sm:p-4 lg:p-6',
            title: 'text-base lg:text-lg',
            description: 'text-xs lg:text-sm',
            body: 'min-h-0 p-4 sm:p-4 lg:p-6',
            footer: 'flex-col items-stretch gap-3 p-4 sm:p-4 lg:p-6',
        }"
        @update:open="updateOpen"
    >
        <!-- Custom close button so it can be disabled until the page is ready -->
        <template #close="{ ui }">
            <UButton
                :class="ui.close()"
                icon="i-lucide-x"
                aria-label="Close preferences"
                color="neutral"
                variant="ghost"
                :disabled="!ready || pending"
            />
        </template>
        <template #body>
            <p v-if="!ready" class="mb-4 text-sm">
                JavaScript is required to enter the portal.
            </p>
            <dl class="space-y-3 text-xs lg:space-y-4 lg:text-sm">
                <div>
                    <dt class="font-semibold">
                        Essential storage
                    </dt>
                    <dd class="mt-1">
                        Required for secure access and sign-in. Always enabled where needed.
                    </dd>
                </div>
                <div>
                    <dt class="font-semibold">
                        Optional storage
                    </dt>
                    <dd class="mt-1">
                        Save your choice for analytics and personalization when connected.
                    </dd>
                </div>
            </dl>
            <p v-if="privacyChoice" class="mt-3 text-xs lg:mt-4 lg:text-sm" role="status">
                Saved: {{ privacyChoice === "accepted" ? "Accept optional storage" : "Reject optional storage" }}.
            </p>
        </template>
        <template #footer>
            <UCheckbox
                v-model="enterFullscreen"
                label="Enter fullscreen"
                :disabled="!ready || !supported || pending"
                :aria-describedby="!supported ? fullscreenHintId : undefined"
            />
            <p v-if="ready && !supported" :id="fullscreenHintId" class="text-sm">
                Fullscreen is unavailable in this browser. You can continue normally.
            </p>
            <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:gap-3">
                <UButton
                    label="Reject optional & Continue"
                    color="neutral"
                    variant="outline"
                    class="justify-center text-xs lg:text-sm"
                    block
                    :disabled="!ready || pending"
                    @click="savePrivacyChoice('rejected')"
                />
                <UButton
                    label="Accept & Continue"
                    color="primary"
                    variant="solid"
                    class="justify-center text-xs lg:text-sm"
                    block
                    :disabled="!ready || pending"
                    @click="savePrivacyChoice('accepted')"
                />
            </div>
        </template>
    </UModal>
</template>
