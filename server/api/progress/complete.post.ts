import { readBody } from 'h3';
import { z } from 'zod';

const bodySchema = z.object({
  topicId: z.string().min(1),
  lessonId: z.string().min(1),
  completed: z.boolean(),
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
  const existing = db.prepare(
    'SELECT visited_at, completed_at FROM lesson_progress WHERE user_id = ? AND topic_id = ? AND lesson_id = ?'
  ).get(user.id, body.topicId, body.lessonId) as any;
  const wasCompleted = Boolean(existing?.completed_at);
  const completedAt = body.completed ? (existing?.completed_at || now) : null;
  db.prepare(
    `INSERT INTO lesson_progress (user_id, topic_id, lesson_id, visited_at, completed_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, topic_id, lesson_id) DO UPDATE SET
       visited_at = COALESCE(lesson_progress.visited_at, excluded.visited_at),
       completed_at = excluded.completed_at`
  ).run(user.id, body.topicId, body.lessonId, now, completedAt);
  if (body.completed && !wasCompleted) {
    db.prepare(
      `INSERT INTO daily_activity (user_id, day, visits, completions) VALUES (?, ?, 0, 1)
       ON CONFLICT(user_id, day) DO UPDATE SET completions = completions + 1`
    ).run(user.id, day);
  } else if (!body.completed && wasCompleted && existing?.completed_at) {
    const completedDay = new Date(existing.completed_at).toISOString().slice(0, 10);
    db.prepare('UPDATE daily_activity SET completions = MAX(completions - 1, 0) WHERE user_id = ? AND day = ?').run(user.id, completedDay);
  }
  return { topicId: body.topicId, lessonId: body.lessonId, visitedAt: existing?.visited_at || now, completedAt };
});
