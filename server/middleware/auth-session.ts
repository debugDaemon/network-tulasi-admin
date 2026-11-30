// Lets the Vue renderer read the request's session (app/stores/auth.ts) without bundling server code into the app.
// Lazy: requests that never ask, such as assets, images and /api/auth/*, never touch the database.
export default defineEventHandler((event) => {
    event.context.getAuthSession = () => getAuthSession(event);
});
