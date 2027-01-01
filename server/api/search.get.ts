export default defineEventHandler((event) => {
  const user = requireUser(event);
  const q = String(getQuery(event).q || '').slice(0, 120);
  const results = searchContent(q, 24, user);
  return { query: q, results };
});
