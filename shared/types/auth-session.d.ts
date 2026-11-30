import type { Session, User } from "better-auth";

declare module "h3" {
    // eslint-disable-next-line ts/consistent-type-definitions -- module augmentation only merges into an interface
    interface H3EventContext {
        // Set by server/middleware/auth-session.ts; resolves the request's session at most once (null for guests).
        getAuthSession?: () => Promise<{ session: Session; user: User } | null>;
    }
}
