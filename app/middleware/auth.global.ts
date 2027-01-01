export default defineNuxtRouteMiddleware((to) => {
  if (!to.path.startsWith('/topics')) return;
  const { user } = useAuth();
  if (import.meta.server) {
    const event = useRequestEvent();
    const serverUser = event?.context?.user as any;
    if (serverUser) user.value = { id: serverUser.id, username: serverUser.username, displayName: serverUser.displayName || null };
  }
  if (!user.value) {
    return navigateTo({ path: '/login', query: { redirect: to.fullPath } });
  }
});
