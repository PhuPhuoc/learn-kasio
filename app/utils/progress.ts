import type { ProgressData } from '~/composables/useProgress';

export function isLessonDone(progress: ProgressData, topicId: string, uid: string): boolean {
  return Boolean(progress.lessons?.[topicId]?.[uid]?.completedAt);
}

export function isLessonVisited(progress: ProgressData, topicId: string, uid: string): boolean {
  return Boolean(progress.lessons?.[topicId]?.[uid]?.visitedAt);
}

export function sectionStats(section: any, topicId: string, progress: ProgressData) {
  const total = section.lessons?.length || 0;
  const done = (section.lessons || []).filter((l: any) => isLessonDone(progress, topicId, l.uid || `${section.id}/${l.id}`)).length;
  const pct = total ? (done / total) * 100 : 0;
  return { done, total, pct, complete: total > 0 && done === total };
}

export function topicStats(topic: any, progress: ProgressData) {
  let done = 0;
  let total = 0;
  for (const s of topic.sections || []) {
    for (const l of s.lessons || []) {
      total++;
      if (isLessonDone(progress, topic.id, l.uid || `${s.id}/${l.id}`)) done++;
    }
  }
  const pct = total ? (done / total) * 100 : 0;
  const totalMin = topic.stats?.totalMinutes || topic.sections?.reduce((sum: number, s: any) => sum + (s.minutes || 0), 0) || 0;
  const remainingMin = Math.round(totalMin * (1 - pct / 100));
  return { done, total, pct, complete: total > 0 && done === total, totalMin, remainingMin };
}

export function regionStats(region: any, topic: any, progress: ProgressData) {
  const ids = new Set(region.sections || []);
  let done = 0;
  let total = 0;
  for (const s of topic.sections || []) {
    if (!ids.has(s.id)) continue;
    for (const l of s.lessons || []) {
      total++;
      if (isLessonDone(progress, topic.id, l.uid || `${s.id}/${l.id}`)) done++;
    }
  }
  return { done, total };
}

export function activeDaysCount(days: Record<string, { visits: number; completions: number }> = {}): number {
  return Object.values(days || {}).filter((d) => (d.visits || 0) + (d.completions || 0) > 0).length;
}

export function computeStreak(days: Record<string, { visits: number; completions: number }> = {}): number {
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(12, 0, 0, 0);
  const todayActive = (days[dayKey(cursor)]?.visits || 0) + (days[dayKey(cursor)]?.completions || 0) > 0;
  if (!todayActive) cursor.setDate(cursor.getDate() - 1);
  for (let i = 0; i < 400; i++) {
    const entry = days[dayKey(cursor)];
    if (!entry || (entry.visits || 0) + (entry.completions || 0) <= 0) break;
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function topicLessonRoute(topicId: string, sectionId: string, lessonId: string): string {
  return `/topics/${topicId}/sections/${sectionId}/lessons/${lessonId}`;
}

export function continueInfo(topic: any, progress: ProgressData) {
  if (!topic) return null;
  const lessonRoute = (section: any, lesson: any) => topicLessonRoute(topic.id, section.id, lesson.id);
  // 1) last visited lesson in this topic, only while still unfinished
  const last = progress.lastLesson;
  if (last && last.topicId === topic.id) {
    let lastMatch = null;
    for (const s of topic.sections || []) {
      for (const l of s.lessons || []) {
        if ((l.uid || `${s.id}/${l.id}`) === last.lessonId) {
          lastMatch = { section: s, lesson: l };
          break;
        }
      }
      if (lastMatch) break;
    }
    if (lastMatch) {
      const uid = lastMatch.lesson.uid || `${lastMatch.section.id}/${lastMatch.lesson.id}`;
      if (!isLessonDone(progress, topic.id, uid)) {
        return {
          section: lastMatch.section,
          lesson: lastMatch.lesson,
          route: lessonRoute(lastMatch.section, lastMatch.lesson),
          resume: true,
          allDone: false,
        };
      }
    }
  }
  // 2) first incomplete lesson
  for (const s of topic.sections || []) {
    for (const l of s.lessons || []) {
      const uid = l.uid || `${s.id}/${l.id}`;
      if (!isLessonDone(progress, topic.id, uid)) {
        return { section: s, lesson: l, route: lessonRoute(s, l), resume: false, allDone: false };
      }
    }
  }
  // 3) first lesson (all done)
  const firstSection = topic.sections?.[0];
  const firstLesson = firstSection?.lessons?.[0];
  if (firstSection && firstLesson) {
    return { section: firstSection, lesson: firstLesson, route: lessonRoute(firstSection, firstLesson), resume: false, allDone: true };
  }
  return null;
}
