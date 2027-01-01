export interface AiLesson {
  id: string;
  uid: string;
  legacyId?: string;
  title: string;
  order: number;
  numLabel: string;
  durationMin: number;
  type: string;
  language: string;
  prereq: string;
  summary: string;
  originalUrl: string;
  quizCount: number;
  hasCode: boolean;
  hasOutputs: boolean;
}

export interface AiSection {
  id: string;
  legacyId?: string;
  title: string;
  short: string;
  description: string;
  prereq: string;
  startCommand?: string;
  order: number;
  numLabel: string;
  region: string | null;
  color: string;
  lessonCount: number;
  minutes: number;
  hours: number;
  lessons: AiLesson[];
}

export interface AiTopic {
  id: string;
  title: string;
  description: string;
  order: number;
  sectionLabel: string;
  sectionLabelPlural: string;
  lessonLabel: string;
  theme: string;
  regions: { id: string; name: string; color: string; range?: string; blurb?: string; sections: string[] }[];
  sections: AiSection[];
  stats: { sections: number; lessons: number; totalMinutes: number; totalHours: number; quizzes: number; quizQuestions: number };
}

export async function useAiTopic() {
  const headers = import.meta.server ? useRequestHeaders(['cookie']) : undefined;
  const { data, pending, refresh } = await useAsyncData(
    'ai-topic',
    () => $fetch<{ topic: AiTopic }>('/api/topics/ai-engineering', { headers }),
    { default: () => ({ topic: null as AiTopic | null }) }
  );
  const topic = computed(() => data.value?.topic || null);
  return { topic, pending, refresh };
}
