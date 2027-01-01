<script setup lang="ts">
definePageMeta({ layout: 'topic-ai' });

const route = useRoute();
const { topic } = await useAiTopic();
const { state: progress, load } = useProgress();
await load();
const { openMap } = useAiModals();

const t = computed(() => topic.value!);
const sectionId = computed(() => String(route.params.section || ''));
const section = computed(() => t.value?.sections.find((s) => s.id === sectionId.value) || null);
if (!section.value) {
  throw createError({ statusCode: 404, statusMessage: 'Không tìm thấy chương.', fatal: true });
}
const sec = computed(() => section.value!);
useHead(() => ({ title: `${sec.value.title} — AI Engineering` }));

const region = computed(() => t.value.regions.find((r) => r.id === sec.value.region) || null);
const stats = computed(() => sectionStats(sec.value, t.value.id, progress.value));
const pctLabel = computed(() => formatPercent(stats.value.pct));
const statusLabel = computed(() => (stats.value.complete ? 'Hoàn thành' : `${formatPercent(stats.value.pct)} hoàn thành`));
const index = computed(() => t.value.sections.findIndex((s) => s.id === sec.value.id));
const prevSection = computed(() => (index.value > 0 ? t.value.sections[index.value - 1] : null));
const nextSection = computed(() => (index.value >= 0 && index.value < t.value.sections.length - 1 ? t.value.sections[index.value + 1] : null));
const firstLesson = computed(() => sec.value.lessons[0] || null);
const quizTotal = computed(() => sec.value.lessons.reduce((sum, l) => sum + (l.quizCount || 0), 0));
const firstIncomplete = computed(() => sec.value.lessons.find((l) => !isLessonDone(progress.value, t.value.id, l.uid)) || firstLesson.value);
const continueRoute = computed(() => (firstIncomplete.value ? topicLessonRoute(t.value.id, sec.value.id, firstIncomplete.value.id) : null));
const continueLabel = computed(() => (stats.value.done > 0 ? (stats.value.complete ? `Ôn lại từ bài ${firstLesson.value?.numLabel || ''}` : 'Tiếp tục chương') : `Bắt đầu ${t.value.sectionLabel.toLowerCase()}`));

function lessonStateClass(l: any) {
  const entry = progress.value.lessons?.[t.value.id]?.[l.uid];
  return {
    'is-done': Boolean(entry?.completedAt),
    'is-visited': Boolean(entry?.visitedAt) && !entry?.completedAt,
  };
}
</script>

<template>
  <div class="phase-page" :style="{ '--reg': `var(--${sec.color})` }">
    <section class="phase-hero">
      <div class="phase-hero-grid">
        <div>
          <nav class="crumbs" aria-label="Breadcrumb">
            <NuxtLink :to="`/topics/${t.id}`">Tổng quan</NuxtLink>
            <span class="sep">/</span>
            <span>{{ region?.name }}</span>
            <span class="sep">/</span>
            <span>{{ t.sectionLabel }} {{ sec.numLabel }}</span>
          </nav>
          <p class="eyebrow">Vùng {{ region?.name }} · {{ region?.range }}</p>
          <h1>{{ sec.title }}</h1>
          <p v-if="sec.description" class="phase-lede">{{ sec.description }}</p>
          <div class="phase-meta">
            <span class="chip"><UiIcon name="layers" :size="14" /> {{ sec.lessonCount }} bài</span>
            <span class="chip"><UiIcon name="clock" :size="14" /> ~{{ formatHours(sec.minutes) }}</span>
            <span v-if="quizTotal > 0" class="chip chip--info"><UiIcon name="book" :size="14" /> {{ quizTotal }} câu quiz</span>
            <span v-if="sec.prereq" class="chip">Tiên quyết · {{ sec.prereq }}</span>
          </div>
          <div class="phase-actions">
            <NuxtLink v-if="continueRoute" class="btn btn--primary" :to="continueRoute">
              <UiIcon name="play" :size="15" />
              {{ continueLabel }}
            </NuxtLink>
            <button type="button" class="btn btn--ghost" @click="openMap">
              <UiIcon name="map" :size="16" />
              Bản đồ sao
            </button>
          </div>
        </div>
        <div class="phase-hero-side">
          <div class="ring ring--phase-hero" :style="{ '--p': stats.pct }">
            <div class="phase-hero-num">
              <strong>{{ stats.done }}/{{ sec.lessonCount }}</strong>
              <span>bài</span>
            </div>
          </div>
          <small>{{ statusLabel }}</small>
        </div>
      </div>
    </section>

    <section class="lesson-list-card" aria-label="Danh sách bài học">
      <header class="lesson-list-head">
        <h2>Danh sách bài</h2>
        <span>{{ sec.lessonCount }} bài · ~{{ formatHours(sec.minutes) }}</span>
      </header>
      <div>
        <NuxtLink
          v-for="l in sec.lessons"
          :key="l.id"
          class="lesson-row"
          :class="lessonStateClass(l)"
          :to="topicLessonRoute(t.id, sec.id, l.id)"
        >
          <span class="lesson-status" aria-hidden="true"><UiIcon name="check" :size="13" /></span>
          <span class="lesson-num">{{ l.numLabel }}</span>
          <span class="lesson-title-wrap">
            <span class="lesson-title">{{ l.title }}</span>
            <span class="lesson-sub">
              <span v-if="l.type">{{ l.type }}</span>
              <span v-if="l.type" class="dot-sep"></span>
              <span>{{ l.quizCount ? `${l.quizCount} câu quiz` : 'Không có quiz' }}</span>
            </span>
          </span>
          <span class="lesson-row-side">
            <span class="lesson-duration"><UiIcon name="clock" :size="13" /> {{ formatMinutes(l.durationMin) }}</span>
          </span>
          <span class="lesson-row-arrow" aria-hidden="true"><UiIcon name="chevron-right" :size="16" /></span>
        </NuxtLink>
      </div>
    </section>

    <nav class="phase-nav" aria-label="Chương trước và chương sau">
      <NuxtLink v-if="prevSection" :to="`/topics/${t.id}/sections/${prevSection.id}`">
        <span class="pn-arrow"><UiIcon name="arrow-left" :size="18" /></span>
        <span><small>{{ t.sectionLabel }} trước</small><strong>{{ prevSection.numLabel }} · {{ prevSection.short }}</strong></span>
      </NuxtLink>
      <span v-else />
      <NuxtLink v-if="nextSection" class="pn-next" :to="`/topics/${t.id}/sections/${nextSection.id}`">
        <span class="pn-arrow"><UiIcon name="arrow-right" :size="18" /></span>
        <span><small>{{ t.sectionLabel }} sau</small><strong>{{ nextSection.numLabel }} · {{ nextSection.short }}</strong></span>
      </NuxtLink>
      <span v-else />
    </nav>

    <footer class="site-footer">
      <span>{{ t.sectionLabel }} {{ sec.numLabel }} / {{ t.stats.sections }} · {{ region?.name }}</span>
      <NuxtLink :to="`/topics/${t.id}`">← Về tổng quan</NuxtLink>
    </footer>
  </div>
</template>
