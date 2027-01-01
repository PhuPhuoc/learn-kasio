export default defineEventHandler((event) => {
  const url = event.path || '';
  // Session middleware runs for pages and API; skip static asset paths.
  if (/\.(?:js|css|woff2?|png|jpe?g|webp|svg|ico|map)$/i.test(url)) return;
  const user = findSessionUser(event);
  if (user) event.context.user = user;
});
