export default defineEventHandler((event) => {
  requireUser(event);
  const q = String(getQuery(event).q || '').slice(0, 120);
  const results = searchContent(q, 24);
  return { query: q, results };
});
