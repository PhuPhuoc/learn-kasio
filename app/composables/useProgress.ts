export interface LessonProgressEntry {
  visitedAt: number | null;
  completedAt: number | null;
}

export interface ProgressData {
  lessons: Record<string, Record<string, LessonProgressEntry>>;
  days: Record<string, { visits: number; completions: number }>;
  lastLesson: { topicId: string; lessonId: string; visitedAt: number } | null;
}

const emptyProgress = (): ProgressData => ({ lessons: {}, days: {}, lastLesson: null });

function normalizeProgress(raw: any): ProgressData {
  return {
    lessons: raw?.lessons && typeof raw.lessons === 'object' ? raw.lessons : {},
    days: raw?.days && typeof raw.days === 'object' ? raw.days : {},
    lastLesson: raw?.lastLesson || null,
  };
}

export function useProgress() {
  const state = useState<ProgressData>('kasio:progress', emptyProgress);
  const loaded = useState<boolean>('kasio:progress:loaded', () => false);
  const headers = import.meta.server ? useRequestHeaders(['cookie']) : undefined;

  async function load(force = false) {
    if (!force && loaded.value) return state.value;
    const nuxtApp = useNuxtApp();
    const key = force ? '__progressForcePromise' : '__progressPromise';
    if (!force && (nuxtApp as any)[key]) return (nuxtApp as any)[key];
    const promise = $fetch<ProgressData>('/api/progress', { headers })
      .then((res) => {
        state.value = normalizeProgress(res);
        loaded.value = true;
        return state.value;
      })
      .finally(() => {
        (nuxtApp as any)[key] = null;
      });
    (nuxtApp as any)[key] = promise;
    return promise;
  }

  function reset() {
    state.value = emptyProgress();
    loaded.value = false;
  }

  function lessonState(topicId: string, lessonId: string): LessonProgressEntry | null {
    return state.value.lessons[topicId]?.[lessonId] || null;
  }

  function isCompleted(topicId: string, lessonId: string): boolean {
    return Boolean(lessonState(topicId, lessonId)?.completedAt);
  }

  async function toggleComplete(topicId: string, lessonId: string, completed: boolean) {
    const res = await $fetch<{ topicId: string; lessonId: string; visitedAt: number | null; completedAt: number | null }>(
      '/api/progress/complete',
      { method: 'POST', body: { topicId, lessonId, completed } }
    );
    if (!state.value.lessons[topicId]) state.value.lessons[topicId] = {};
    state.value.lessons[topicId][lessonId] = { visitedAt: res.visitedAt, completedAt: res.completedAt };
    return res;
  }

  async function recordVisit(topicId: string, lessonId: string) {
    const res = await $fetch<{ topicId: string; lessonId: string; visitedAt: number }>('/api/progress/visit', {
      method: 'POST',
      body: { topicId, lessonId },
    });
    if (!state.value.lessons[topicId]) state.value.lessons[topicId] = {};
    const prev = state.value.lessons[topicId][lessonId];
    state.value.lessons[topicId][lessonId] = {
      visitedAt: res.visitedAt,
      completedAt: prev?.completedAt || null,
    };
    state.value.lastLesson = { topicId, lessonId, visitedAt: res.visitedAt };
    const day = dayKey(new Date());
    if (!state.value.days[day]) state.value.days[day] = { visits: 0, completions: 0 };
    state.value.days[day].visits += 1;
    return res;
  }

  async function importLegacy(legacy: { lessons: Record<string, any>; days: Record<string, any> }) {
    const res = await $fetch<{ importedLessons: number; importedDays: number }>('/api/progress/import', {
      method: 'POST',
      body: { legacy },
    });
    await load(true);
    return res;
  }

  return {
    state,
    loaded,
    load,
    reset,
    lessonState,
    isCompleted,
    toggleComplete,
    recordVisit,
    importLegacy,
  };
}
