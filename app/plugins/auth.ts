export default defineNuxtPlugin(() => {
  const { user } = useAuth();
  if (import.meta.server) {
    const event = useRequestEvent();
    const serverUser = (event?.context?.user as any) || null;
    user.value = serverUser ? { id: serverUser.id, username: serverUser.username, displayName: serverUser.displayName || null } : null;
  }
});
