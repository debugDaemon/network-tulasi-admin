// User-facing messages for GitHub sign-in and log out problems, used by pages/error.vue and the toasts in stores/auth.ts.
// Functions in utils/ are auto-imported by Nuxt.

export type AuthErrorMessage = {
    title: string;
    description: string;
    // Colour of the alert or toast: "warning" for milder problems the user can usually fix, "error" otherwise
    tone: "error" | "warning";
    // Iconify name from the locally installed collections (lucide), rendered by Nuxt Icon.
    icon: string;
};

// Messages shared by several error codes in the table below
const sessionExpired: AuthErrorMessage = {
    title: "Sign-in session expired",
    description: "Your sign-in could not be verified. This usually happens when it was started in another tab or browser, or took too long. Please try again.",
    tone: "error",
    icon: "i-lucide-clock-alert"
};

const rejectedByGitHub: AuthErrorMessage = {
    title: "GitHub did not confirm the sign-in",
    description: "The authorization from GitHub was rejected or has expired. Please try again.",
    tone: "error",
    icon: "i-lucide-key-round"
};

const accountConflict: AuthErrorMessage = {
    title: "This GitHub account is already in use",
    description: "It is linked to a different user. Sign in with the account you used before, or contact an administrator.",
    tone: "error",
    icon: "i-lucide-link-2-off"
};

const misconfigured: AuthErrorMessage = {
    title: "GitHub sign-in is unavailable",
    description: "Sign-in is not configured correctly. Please contact an administrator.",
    tone: "error",
    icon: "i-lucide-wrench"
};

const githubDown: AuthErrorMessage = {
    title: "GitHub is having trouble",
    description: "GitHub could not complete the request. Please try again in a moment.",
    tone: "error",
    icon: "i-lucide-cloud-off"
};

// Shown for any code not listed in the table
export const fallbackAuthError: AuthErrorMessage = {
    title: "Sign-in failed",
    description: "Something went wrong on our side. Please try again.",
    tone: "error",
    icon: "i-lucide-circle-alert"
};

// Keys are the `?error=` codes Better Auth redirects with, plus the standard OAuth codes GitHub can send.
const callbackErrors: Record<string, AuthErrorMessage> = {
    access_denied: {
        title: "Sign-in cancelled",
        description: "You declined GitHub's authorization request. Approve it to sign in.",
        tone: "warning",
        icon: "i-lucide-ban"
    },
    state_mismatch: sessionExpired,
    state_not_found: sessionExpired,
    please_restart_the_process: sessionExpired,
    invalid_code: rejectedByGitHub,
    no_code: rejectedByGitHub,
    unable_to_get_user_info: {
        title: "Could not read your GitHub profile",
        description: "GitHub did not return your profile details. Please try again.",
        tone: "error",
        icon: "i-lucide-user-x"
    },
    email_not_found: {
        title: "No email address on your GitHub account",
        description: "Add a verified primary email in your GitHub email settings, then try again.",
        tone: "error",
        icon: "i-lucide-mail-x"
    },
    email_not_verified: {
        title: "Email address not verified",
        description: "Verify your primary email address on GitHub, then try again.",
        tone: "warning",
        icon: "i-lucide-mail-warning"
    },
    account_already_linked_to_different_user: accountConflict,
    email_does_not_match: accountConflict,
    unable_to_link_account: accountConflict,
    oauth_provider_not_found: misconfigured,
    no_callback_url: misconfigured,
    issuer_missing: misconfigured,
    issuer_mismatch: misconfigured,
    nonce_binding_missing: misconfigured,
    redirect_uri_mismatch: misconfigured,
    incorrect_client_credentials: misconfigured,
    application_suspended: misconfigured,
    temporarily_unavailable: githubDown,
    server_error: githubDown
};

// The error page is reachable by anyone with a crafted link, so only codes from the table above produce
// text; anything else, including `error_description`, is never rendered.
export function describeAuthError(code?: string | null): AuthErrorMessage {
    return (code && Object.hasOwn(callbackErrors, code) ? callbackErrors[code] : undefined) ?? fallbackAuthError;
}

// Toast wording for each request the auth store makes
const requestActions = {
    "sign-in": { title: "GitHub sign-in failed", attempts: "sign-in attempts" },
    "sign-out": { title: "Log out failed", attempts: "log out attempts" }
};

// Messages for a sign-in request that failed before leaving for GitHub, or a log out request that failed.
export function describeRequestError(
    failure?: { status?: number; message?: string },
    action: keyof typeof requestActions = "sign-in"
): AuthErrorMessage {
    const { title, attempts } = requestActions[action];
    const status = failure?.status;

    // 403: blocked by the CSRF check (usually a stale page) or by the server
    if (status === 403) {
        return { title, description: "Your security token expired or the request was blocked. Refresh the page and try again.", tone: "error", icon: "i-lucide-shield-alert" };
    }
    // 429: rate limited
    if (status === 429) {
        return { title, description: `Too many ${attempts}. Wait a minute and try again.`, tone: "warning", icon: "i-lucide-timer" };
    }
    // 5xx: server error
    if (status && status >= 500) {
        return { title, description: "Our server hit a problem. Please try again in a moment.", tone: "error", icon: "i-lucide-server-crash" };
    }
    // No status and no message: the request never got a response (offline or network failure)
    if (status === undefined && !failure?.message) {
        const offline = typeof navigator !== "undefined" && navigator.onLine === false;
        return offline
            ? { title, description: "You appear to be offline. Check your connection and try again.", tone: "warning", icon: "i-lucide-wifi-off" }
            : { title, description: "We could not reach the server. Check your connection and try again.", tone: "error", icon: "i-lucide-cloud-off" };
    }

    // Anything else: show the server's message if it sent one
    return { title, description: failure?.message || "Please try again.", tone: "error", icon: "i-lucide-circle-alert" };
}
