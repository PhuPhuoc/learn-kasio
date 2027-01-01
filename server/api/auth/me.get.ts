export default defineEventHandler((event) => {
  const user = event.context.user || findSessionUser(event);
  return { user: user || null };
});
