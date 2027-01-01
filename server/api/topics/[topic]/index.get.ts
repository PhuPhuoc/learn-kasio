export default defineEventHandler((event) => {
  requireUser(event);
  const topicId = getRouterParam(event, 'topic');
  const topic = publicManifest().topics.find((t: any) => t.id === topicId);
  if (!topic) throw createError({ statusCode: 404, statusMessage: 'Không tìm thấy chủ đề.' });
  return { topic };
});
