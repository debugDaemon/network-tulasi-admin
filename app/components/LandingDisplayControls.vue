<script setup lang="ts">
const storageKey = "tulasi:landing-welcome:v1";
const privacyStorageKey = "tulasi:optional-storage-choice:v1";
const dismissed = useState("landing-welcome-dismissed", () => false);
const privacyChoice = useState<"accepted" | "rejected" | null>("landing-optional-storage-choice", () => null);
const privacyLoaded = useState("landing-optional-storage-loaded", () => false);
const toast = useToast();
const dialog = useTemplateRef<HTMLDialogElement>("dialog");
const ready = ref(false);
const supported = ref(false);
const enterFullscreen = ref(true);
const isFullscreen = ref(false);
const pending = ref(false);
const titleId = useId();
const descriptionId = useId();
const fullscreenHintId = useId();
let storageAvailable = true;
let disposed = false;
let ownsFullscreen = false;

function reportStorageError(error: unknown) {
    storageAvailable = false;
    console.warn("Unable to persist the landing welcome dismissal.", error);
    toast.add({
        title: "Display preferences cannot be saved",
        description: "You can continue normally. The welcome message may appear again after a reload.",
        color: "warning"
    });
}

function dismiss() {
    dismissed.value = true;
    if (storageAvailable) {
        try {
            sessionStorage.setItem(storageKey, "dismissed");
        } catch (error) {
            reportStorageError(error);
        }
    }
    dialog.value?.close();
}

function syncFullscreen() {
    isFullscreen.value = document.fullscreenElement !== null;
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

function savePrivacyChoice(choice: "accepted" | "rejected") {
    if (enterFullscreen.value) {
        void requestFullscreen();
    }
    privacyChoice.value = choice;
    try {
        sessionStorage.setItem(privacyStorageKey, choice);
    } catch (error) {
        console.warn("Unable to save the optional storage preference.", error);
        toast.add({
            title: "Privacy preference could not be saved",
            description: "Your choice is available for this page session only. Browser storage may be blocked.",
            color: "warning"
        });
    }
    dismiss();
}

function openPreferences() {
    dialog.value?.showModal();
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

onMounted(async () => {
    supported.value = typeof document.documentElement.requestFullscreen === "function"
        && document.fullscreenEnabled === true;
    ready.value = true;
    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);

    if (!dismissed.value) {
        try {
            dismissed.value = sessionStorage.getItem(storageKey) === "dismissed";
        } catch (error) {
            reportStorageError(error);
        }
    }
    if (!privacyLoaded.value) {
        privacyLoaded.value = true;
        try {
            const savedChoice = sessionStorage.getItem(privacyStorageKey);
            if (savedChoice === "accepted" || savedChoice === "rejected") {
                privacyChoice.value = savedChoice;
            } else if (savedChoice !== null) {
                throw new Error("Unrecognized optional storage preference.");
            }
        } catch (error) {
            console.warn("Unable to read the optional storage preference.", error);
            toast.add({
                title: "Privacy preference could not be read",
                description: "No saved choice has been applied. You can choose your preference again.",
                color: "warning"
            });
        }
    }
    // Apply capability checks before the dialog chooses its first focus target.
    await nextTick();
    if (!disposed && !dismissed.value) {
        dialog.value?.showModal();
    }
});

onBeforeUnmount(() => {
    disposed = true;
    document.removeEventListener("fullscreenchange", syncFullscreen);
    dialog.value?.close();
    void exitOwnedFullscreen();
});
</script>

<template>
    <UButton
        v-if="ready"
        icon="i-lucide-shield-check"
        aria-label="Privacy preferences"
        title="Privacy preferences"
        color="neutral"
        variant="ghost"
        @click="openPreferences"
    />
    <UButton
        v-if="ready"
        :icon="isFullscreen ? 'i-lucide-minimize' : 'i-lucide-maximize'"
        :aria-label="isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'"
        :title="supported ? (isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen') : 'Fullscreen is unavailable in this browser'"
        :disabled="(!supported && !isFullscreen) || pending"
        color="neutral"
        variant="ghost"
        @click="toggleFullscreen"
    />

    <dialog
        ref="dialog"
        class="modal"
        :aria-labelledby="titleId"
        :aria-describedby="descriptionId"
        @cancel.prevent="dismiss"
    >
        <div class="modal-box flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl flex-col overflow-hidden">
            <div class="flex shrink-0 items-start justify-between gap-4">
                <div>
                    <p class="text-xs font-semibold tracking-widest uppercase">
                        Tulasi Network
                    </p>
                    <h2 :id="titleId" class="mt-2 text-2xl font-semibold">
                        Privacy &amp; preferences
                    </h2>
                </div>
                <UButton
                    icon="i-lucide-x"
                    aria-label="Close preferences"
                    color="neutral"
                    variant="ghost"
                    @click="dismiss"
                />
            </div>

            <div class="min-h-0 overflow-y-auto">
                <p :id="descriptionId" class="mt-4 text-sm leading-relaxed">
                    Choose your preference for optional cookies and similar storage.
                    Your choice is separate from the storage needed to operate and protect the portal.
                </p>
                <dl class="mt-5 space-y-4 rounded-box border border-base-300 p-4 text-sm">
                    <div>
                        <dt class="font-semibold">
                            Essential storage
                        </dt>
                        <dd class="mt-1 leading-relaxed">
                            Used where required for secure access, sign-in sessions and request protection.
                            These functions are not disabled by rejecting optional storage.
                        </dd>
                    </div>
                    <div>
                        <dt class="font-semibold">
                            Optional storage
                        </dt>
                        <dd class="mt-1 leading-relaxed">
                            Your preference for optional analytics and personalization will be available
                            to services when they are connected.
                        </dd>
                    </div>
                </dl>
                <p class="mt-4 text-sm leading-relaxed">
                    Currently, these controls save your preference only; they do not enable or block
                    cookies, analytics or the embedded website. They do not change your authentication session.
                </p>
                <p v-if="privacyChoice" class="mt-3 text-sm" role="status">
                    Your recorded preference: {{ privacyChoice === "accepted" ? "Accept optional storage" : "Reject optional storage" }}.
                    You can update it below.
                </p>

                <p v-if="!supported" :id="fullscreenHintId" class="mt-3 text-sm">
                    Fullscreen is unavailable in this browser. You can continue normally.
                </p>
            </div>

            <form method="dialog" class="mt-5 shrink-0 border-t border-base-300 pt-4" @submit.prevent>
                <label class="flex cursor-pointer items-center gap-2 text-sm font-medium">
                    <input
                        v-model="enterFullscreen"
                        type="checkbox"
                        class="checkbox checkbox-sm"
                        :disabled="!supported"
                        :aria-describedby="supported ? `${descriptionId}-fullscreen` : fullscreenHintId"
                    >
                    Enter fullscreen
                </label>
                <p :id="`${descriptionId}-fullscreen`" class="mt-2 text-xs leading-relaxed">
                    Either Continue action enters fullscreen if selected, where supported.
                    Exit at any time using your browser's exit control or Escape on desktop.
                    Closing this dialog does not change your privacy choice or enter fullscreen.
                </p>
                <div class="modal-action grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button type="button" class="btn h-auto min-h-10 py-2" @click="savePrivacyChoice('rejected')">
                        Reject optional &amp; Continue
                    </button>
                    <button type="button" class="btn h-auto min-h-10 py-2" @click="savePrivacyChoice('accepted')">
                        Accept &amp; Continue
                    </button>
                </div>
            </form>
        </div>
    </dialog>
</template>
