<script setup lang="ts">
const props = withDefaults(defineProps<{ active?: boolean }>(), { active: true });
type LandingPreferences = {
    choice: "accepted" | "rejected";
    fullscreen: boolean;
    expiresAt: number;
};

function validPreferences(value: unknown): value is LandingPreferences {
    return typeof value === "object" && value !== null
        && "choice" in value && (value.choice === "accepted" || value.choice === "rejected")
        && "fullscreen" in value && typeof value.fullscreen === "boolean"
        && "expiresAt" in value && typeof value.expiresAt === "number"
        && Number.isFinite(value.expiresAt) && value.expiresAt > Date.now();
}

const preferenceMaxAge = 60 * 60 * 24 * 180;
const preferences = useCookie<unknown>("tulasi-landing-preferences-v2", {
    maxAge: preferenceMaxAge,
    sameSite: "lax",
    secure: !import.meta.dev,
    path: "/"
});
const savedPreferences = validPreferences(preferences.value) ? preferences.value : null;
const dismissed = useState("landing-welcome-dismissed", () => false);
const privacyChoice = useState<"accepted" | "rejected" | null>("landing-optional-storage-choice", () => null);
if (savedPreferences) {
    dismissed.value = true;
    privacyChoice.value = savedPreferences.choice;
}
const toast = useToast();
const open = ref(props.active && !dismissed.value);
const ready = ref(false);
const supported = ref(false);
const enterFullscreen = ref(savedPreferences?.fullscreen ?? true);
const isFullscreen = ref(false);
const pending = ref(false);
const fullscreenHintId = useId();
let disposed = false;
let ownsFullscreen = false;

function dismiss() {
    dismissed.value = true;
    open.value = false;
}

function syncFullscreen() {
    isFullscreen.value = !!document.fullscreenElement;
    if (!isFullscreen.value) {
        ownsFullscreen = false;
    }
}

function reportFullscreenError(error: unknown) {
    console.warn("Unable to change the landing page fullscreen mode.", error);
    toast.add({
        title: "Fullscreen could not be changed",
        description: "You can keep browsing normally. Use your browser's fullscreen controls or try the fullscreen button again.",
        color: "error"
    });
}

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

async function requestFullscreen() {
    if (!supported.value || pending.value || document.fullscreenElement) {
        return;
    }
    pending.value = true;
    try {
        // Keep this call before any await so the button's user activation is preserved.
        await document.documentElement.requestFullscreen();
        ownsFullscreen = document.fullscreenElement === document.documentElement;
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

async function savePrivacyChoice(choice: "accepted" | "rejected", fullscreen = enterFullscreen.value) {
    if (!ready.value || pending.value) {
        return;
    }
    const fullscreenRequest = fullscreen ? requestFullscreen() : undefined;
    privacyChoice.value = choice;
    try {
        preferences.value = {
            choice,
            fullscreen: enterFullscreen.value,
            expiresAt: Date.now() + preferenceMaxAge * 1000
        } satisfies LandingPreferences;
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
    await fullscreenRequest;
    if (!disposed) {
        dismiss();
    }
}

function openPreferences() {
    open.value = true;
}

function updateOpen(value: boolean) {
    if (!value) {
        void savePrivacyChoice("rejected", false);
    }
}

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

onBeforeUnmount(() => {
    disposed = true;
    document.removeEventListener("fullscreenchange", syncFullscreen);
    if (props.active) {
        void exitOwnedFullscreen();
    }
});
</script>

<template>
    <slot
        v-if="!active || dismissed"
        :open-preferences="openPreferences"
        :toggle-fullscreen="toggleFullscreen"
        :supported="supported"
        :is-fullscreen="isFullscreen"
        :pending="pending"
    />
    <div v-else data-landing-entry class="min-h-dvh bg-default">
        <slot name="pending" />
    </div>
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
