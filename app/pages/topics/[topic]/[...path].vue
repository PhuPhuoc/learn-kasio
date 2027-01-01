<script setup lang="ts">
definePageMeta({ layout: 'default' });

const route = useRoute();
const topicId = computed(() => String(route.params.topic || ''));
const segments = computed(() => {
  const raw = route.params.path;
  return (Array.isArray(raw) ? raw : String(raw || '').split('/')).filter(Boolean).map(String);
});
const headers = import.meta.server ? useRequestHeaders(['cookie']) : undefined;

const isLessonRoute = computed(() => segments.value.length === 4 && segments.value[0] === 'sections' && segments.value[2] === 'lessons');
const sectionId = computed(() => (isLessonRoute.value ? segments.value[1] : ''));
const lessonId = computed(() => (isLessonRoute.value ? segments.value[3] : ''));

let topicData: any = { value: null };
try {
  const res = await useAsyncData(
    `fallback-topic:${topicId.value}`,
    () => $fetch<{ topic: any }>(`/api/topics/${topicId.value}`, { headers })
  );
  topicData = res.data;
} catch {}
const topic = computed(() => topicData.value?.topic || null);

let lessonData: any = { value: null };
if (isLessonRoute.value) {
  try {
    const res = await useAsyncData(
      `fallback-lesson:${topicId.value}:${sectionId.value}:${lessonId.value}`,
      () => $fetch<any>(`/api/topics/${topicId.value}/sections/${sectionId.value}/lessons/${lessonId.value}`, { headers })
    );
    lessonData = res.data;
  } catch {}
}
const detail = computed(() => lessonData.value || null);

useHead(() => ({
  title: isLessonRoute.value && detail.value
    ? `${detail.value.lesson.title} — ${topic.value?.title || 'Học tập'}`
    : `${topic.value?.title || 'Chủ đề'} — Kasio`,
}));

if (!topic.value && !isLessonRoute.value) {
  throw createError({ statusCode: 404, statusMessage: 'Không tìm thấy chủ đề.', fatal: true });
}
if (isLessonRoute.value && !detail.value) {
  throw createError({ statusCode: 404, statusMessage: 'Không tìm thấy bài học.', fatal: true });
}

const { load, state: progress, recordVisit, toggleComplete, isCompleted } = useProgress();
await load();
const { show } = useToast();
const done = computed(() => {
  const uid = detail.value?.lesson?.uid;
  return uid ? isCompleted(topicId.value, uid) : false;
});
async function toggleDone() {
  if (!detail.value) return;
  try {
    await toggleComplete(topicId.value, detail.value.lesson.uid, !done.value);
    show(!done.value ? 'Đã đánh dấu hoàn thành.' : 'Đã bỏ đánh dấu.');
  } catch (err: any) {
    show(errorMessage(err), 'error');
  }
}
if (import.meta.client && isLessonRoute.value && detail.value) {
  onMounted(() => recordVisit(topicId.value, detail.value.lesson.uid).catch(() => {}));
}
function lessonRoute(section: string, lesson: string) {
  return `/topics/${topicId.value}/sections/${section}/lessons/${lesson}`;
}
</script>

<template>
  <div v-if="isLessonRoute && detail" class="generic-lesson">
    <nav class="crumbs" aria-label="Breadcrumb">
      <NuxtLink :to="`/topics/${topicId}`">Tổng quan</NuxtLink>
      <span class="sep">/</span>
      <NuxtLink :to="`/topics/${topicId}/sections/${detail.section.id}`">{{ detail.section.title }}</NuxtLink>
      <span class="sep">/</span>
      <span>{{ detail.lesson.numLabel }}</span>
    </nav>
    <h1 style="font-size: 32px; margin: 16px 0 12px">{{ detail.lesson.title }}</h1>
    <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; align-items: center">
      <span class="chip"><UiIcon name="clock" :size="13" /> {{ formatMinutes(detail.lesson.durationMin) }}</span>
      <button type="button" class="complete-btn" :class="{ 'is-done': done }" @click="toggleDone">
        <span class="cb-check"><UiIcon name="check" :size="12" /></span>
        <span>{{ done ? 'Đã học xong' : 'Đánh dấu đã học xong' }}</span>
      </button>
    </div>
    <div class="prose" v-html="detail.html" />
    <QuizPanel v-if="detail.quiz?.questions?.length" :questions="detail.quiz.questions" />
    <nav v-if="detail.prev || detail.next" class="lesson-nav" style="margin-top: 24px">
      <NuxtLink v-if="detail.prev" :to="lessonRoute(detail.section.id, detail.prev.id)">
        <span class="ln-arrow"><UiIcon name="arrow-left" :size="18" /></span>
        <span><small>Bài trước</small><strong>{{ detail.prev.title }}</strong></span>
      </NuxtLink>
      <NuxtLink v-if="detail.next" class="ln-next" :to="lessonRoute(detail.section.id, detail.next.id)">
        <span class="ln-arrow"><UiIcon name="arrow-right" :size="18" /></span>
        <span><small>Bài sau</small><strong>{{ detail.next.title }}</strong></span>
      </NuxtLink>
    </nav>
  </div>

  <div v-else-if="topic" class="generic-topic">
    <p class="eyebrow">Chủ đề</p>
    <h1 style="font-size: 36px; margin: 8px 0 12px">{{ topic.title }}</h1>
    <p style="color: var(--muted); max-width: 70ch; line-height: 1.7">{{ topic.description }}</p>
    <p class="chip" style="display: inline-flex; margin-top: 12px">Giao diện mặc định · {{ topic.stats.lessons }} bài</p>
    <section style="margin-top: 28px; display: grid; gap: 20px">
      <article v-for="s in topic.sections" :key="s.id" class="p-feature">
        <h2 style="font-size: 18px; margin-bottom: 4px">{{ s.numLabel }} · {{ s.title }}</h2>
        <p style="margin-bottom: 10px">{{ s.description }}</p>
        <ul style="list-style: none; padding: 0; margin: 0; display: grid; gap: 6px">
          <li v-for="l in s.lessons" :key="l.id">
            <NuxtLink :to="lessonRoute(s.id, l.id)" style="text-decoration: none; color: var(--fg-soft)">
              {{ l.numLabel }} · {{ l.title }}
            </NuxtLink>
          </li>
        </ul>
      </article>
    </section>
  </div>
  <div v-else class="p-empty">Không tìm thấy nội dung cho đường dẫn này.</div>
</template>
