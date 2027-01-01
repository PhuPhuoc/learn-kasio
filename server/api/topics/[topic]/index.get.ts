export default defineEventHandler((event) => {
  const user = requireUser(event);
  const topicId = getRouterParam(event, 'topic') || '';
  if (!findAccessibleTopic(user, topicId)) {
    throw createError({ statusCode: 404, statusMessage: 'Không tìm thấy chủ đề.' });
  }
  const topic = publicManifest().topics.find((t: any) => t.id === topicId);
  if (!topic) throw createError({ statusCode: 404, statusMessage: 'Không tìm thấy chủ đề.' });
  return { topic };
});
