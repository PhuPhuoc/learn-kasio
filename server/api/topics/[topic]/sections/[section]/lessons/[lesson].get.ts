export default defineEventHandler(async (event) => {
  requireUser(event);
  const topic = getRouterParam(event, 'topic') || '';
  const section = getRouterParam(event, 'section') || '';
  const lesson = getRouterParam(event, 'lesson') || '';
  const detail = await getLessonDetail(topic, section, lesson);
  if (!detail) throw createError({ statusCode: 404, statusMessage: 'Không tìm thấy bài học.' });
  return detail;
});
