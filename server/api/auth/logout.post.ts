export default defineEventHandler((event) => {
  checkOrigin(event);
  destroySession(event);
  return { ok: true };
});
