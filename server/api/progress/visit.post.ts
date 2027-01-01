import { readBody } from 'h3';
import { z } from 'zod';

const bodySchema = z.object({
  topicId: z.string().min(1),
  lessonId: z.string().min(1),
});

export default defineEventHandler(async (event) => {
  checkOrigin(event);
  const user = requireUser(event);
  const body = parseBody(bodySchema, await readBody(event));
  const found = findLessonByUid(body.topicId, body.lessonId);
  if (!found || !canAccessTopic(user, found.topic)) throw createError({ statusCode: 404, statusMessage: 'Không tìm thấy bài học.' });
  const db = useDb();
  const now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10);
  db.prepare(
    `INSERT INTO lesson_progress (user_id, topic_id, lesson_id, visited_at, completed_at)
     VALUES (?, ?, ?, ?, NULL)
     ON CONFLICT(user_id, topic_id, lesson_id) DO UPDATE SET visited_at = excluded.visited_at`
  ).run(user.id, body.topicId, body.lessonId, now);
  db.prepare(
    `INSERT INTO daily_activity (user_id, day, visits, completions) VALUES (?, ?, 1, 0)
     ON CONFLICT(user_id, day) DO UPDATE SET visits = visits + 1`
  ).run(user.id, day);
  return { topicId: body.topicId, lessonId: body.lessonId, visitedAt: now };
});
