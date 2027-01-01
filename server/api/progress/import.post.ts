import { readBody } from 'h3';
import { z } from 'zod';

const importSchema = z.object({
  legacy: z.object({
    lessons: z.record(z.string(), z.any()).default({}),
    days: z.record(z.string(), z.any()).default({}),
  }),
});

export default defineEventHandler(async (event) => {
  checkOrigin(event);
  const user = requireUser(event);
  const body = parseBody(importSchema, await readBody(event));
  const db = useDb();
  const now = Date.now();
  const byLegacy = new Map<string, { topicId: string; lessonId: string }>();
  for (const topic of getInternalTopics()) {
    if (!canAccessTopic(user, topic)) continue;
    for (const section of topic._sections) {
      for (const lesson of section.lessons) {
        if (lesson.legacyId) byLegacy.set(lesson.legacyId, { topicId: topic.id, lessonId: lesson.uid });
        byLegacy.set(lesson.uid, { topicId: topic.id, lessonId: lesson.uid });
      }
    }
  }
  let importedLessons = 0;
  let importedDays = 0;
  const tx = db.transaction(() => {
    for (const [legacyId, raw] of Object.entries(body.legacy.lessons as Record<string, any>)) {
      const target = byLegacy.get(legacyId);
      if (!target || !raw || typeof raw !== 'object') continue;
      const rawCompleted = raw.completedAt ?? raw.doneAt ?? raw.done;
      const completedAt = raw.completedAt ? Number(raw.completedAt) : raw.done ? (Number(raw.doneAt) || now) : null;
      const visitedAt = Number(raw.visitedAt) || Number(raw.doneAt) || Number(raw.completedAt) || null;
      if (!completedAt && !visitedAt) continue;
      db.prepare(
        `INSERT INTO lesson_progress (user_id, topic_id, lesson_id, visited_at, completed_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user_id, topic_id, lesson_id) DO UPDATE SET
           visited_at = COALESCE(excluded.visited_at, lesson_progress.visited_at),
           completed_at = COALESCE(lesson_progress.completed_at, excluded.completed_at)`
      ).run(user.id, target.topicId, target.lessonId, visitedAt, completedAt);
      importedLessons++;
    }
    for (const [day, raw] of Object.entries(body.legacy.days as Record<string, any>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !raw || typeof raw !== 'object') continue;
      const visits = Math.max(0, Math.min(999, Number(raw.visits ?? raw.v) || 0));
      const completions = Math.max(0, Math.min(999, Number(raw.completions ?? raw.c) || 0));
      if (!visits && !completions) continue;
      db.prepare(
        `INSERT INTO daily_activity (user_id, day, visits, completions) VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id, day) DO UPDATE SET
           visits = MAX(visits, excluded.visits),
           completions = MAX(completions, excluded.completions)`
      ).run(user.id, day, visits, completions);
      importedDays++;
    }
  });
  tx();
  return { importedLessons, importedDays };
});
