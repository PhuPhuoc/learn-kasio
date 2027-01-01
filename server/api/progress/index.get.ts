export default defineEventHandler((event) => {
  const user = requireUser(event);
  const db = useDb();
  const rows = db.prepare(
    'SELECT topic_id, lesson_id, visited_at, completed_at FROM lesson_progress WHERE user_id = ?'
  ).all(user.id) as any[];
  const allowedIds = accessibleTopicIds(user);
  const lessons: Record<string, Record<string, { visitedAt: number | null; completedAt: number | null }>> = {};
  let lastLesson: { topicId: string; lessonId: string; visitedAt: number } | null = null;
  for (const row of rows) {
    if (!allowedIds.has(row.topic_id)) continue;
    const topicMap = (lessons[row.topic_id] ??= {});
    topicMap[row.lesson_id] = { visitedAt: row.visited_at || null, completedAt: row.completed_at || null };
    if (row.visited_at && (!lastLesson || row.visited_at > lastLesson.visitedAt)) {
      lastLesson = { topicId: row.topic_id, lessonId: row.lesson_id, visitedAt: row.visited_at };
    }
  }
  const days: Record<string, { visits: number; completions: number }> = {};
  for (const row of db.prepare('SELECT day, visits, completions FROM daily_activity WHERE user_id = ?').all(user.id) as any[]) {
    days[row.day] = { visits: row.visits, completions: row.completions };
  }
  return { lessons, days, lastLesson };
});
