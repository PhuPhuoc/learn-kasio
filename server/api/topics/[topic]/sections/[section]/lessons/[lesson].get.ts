export default defineEventHandler(async (event) => {
  const user = requireUser(event);
  const topic = getRouterParam(event, 'topic') || '';
  const section = getRouterParam(event, 'section') || '';
  const lesson = getRouterParam(event, 'lesson') || '';
  if (!findAccessibleTopic(user, topic)) {
    throw createError({ statusCode: 404, statusMessage: 'Không tìm thấy bài học.' });
  }
  const detail = await getLessonDetail(topic, section, lesson);
  if (!detail) throw createError({ statusCode: 404, statusMessage: 'Không tìm thấy bài học.' });
  return detail;
});
