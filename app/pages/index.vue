<script setup lang="ts">
definePageMeta({ layout: 'default' });

useHead({ title: 'Kasio — Góc học tập nhỏ của bạn' });

// Khoá localStorage của bản Astro cũ; giữ lại để nhập tiến độ đã có.
const LEGACY_PROGRESS_KEY = 'atlas-dem-progress-v1';

const { user } = useAuth();
const { state, load, importLegacy } = useProgress();
const { show } = useToast();
const headers = import.meta.server ? useRequestHeaders(['cookie']) : undefined;

const { data: topicsPayload } = await useAsyncData(
  'kasio:topics',
  () => (user.value ? $fetch<{ topics: any[] }>('/api/topics', { headers }) : Promise.resolve({ topics: [] })),
  { default: () => ({ topics: [] }) }
);

if (user.value) {
  await load();
}

const topics = computed(() => topicsPayload.value?.topics || []);

const topicCards = computed(() =>
  topics.value.map((topic) => {
    const map = state.value.lessons[topic.id] || {};
    const done = Object.values(map).filter((entry) => entry.completedAt).length;
    const total = topic.stats?.lessons || 0;
    const pct = total ? Math.round((done / total) * 100) : 0;
    let continueUrl = `/topics/${topic.id}`;
    let continueLabel = done > 0 ? 'Tiếp tục học' : 'Vào chủ đề';
    const lastLesson = state.value.lastLesson;
    if (lastLesson && lastLesson.topicId === topic.id) {
      const lastEntry = state.value.lessons?.[topic.id]?.[lastLesson.lessonId];
      const [sectionId, ...rest] = lastLesson.lessonId.split('/');
      const lessonId = rest.join('/');
      if (!lastEntry?.completedAt && sectionId && lessonId) {
        continueUrl = `/topics/${topic.id}/sections/${sectionId}/lessons/${lessonId}`;
        continueLabel = 'Tiếp tục học';
      }
    }
    return { ...topic, done, total, pct, continueUrl, continueLabel };
  })
);

const totals = computed(() => {
  const done = topicCards.value.reduce((sum, t) => sum + t.done, 0);
  const total = topicCards.value.reduce((sum, t) => sum + t.total, 0);
  const activeDays = Object.values(state.value.days || {}).filter((d) => d.visits + d.completions > 0).length;
  return { done, total, topics: topics.value.length, activeDays };
});

const legacyAvailable = ref(false);
const legacySummary = ref<{ lessons: number; days: number } | null>(null);
const importing = ref(false);

onMounted(() => {
  if (!user.value) return;
  try {
    const raw = localStorage.getItem(LEGACY_PROGRESS_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const lessons = parsed?.lessons && typeof parsed.lessons === 'object' ? parsed.lessons : {};
    const days = parsed?.days && typeof parsed.days === 'object' ? parsed.days : {};
    const count = Object.values(lessons).filter((l: any) => l?.done).length;
    const dayCount = Object.keys(days).length;
    if (count > 0 || dayCount > 0) {
      legacySummary.value = { lessons: count, days: dayCount };
      legacyAvailable.value = true;
    }
  } catch {}
});

async function handleImportLegacy() {
  if (!legacySummary.value || importing.value) return;
  importing.value = true;
  try {
    const raw = localStorage.getItem(LEGACY_PROGRESS_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const res = await importLegacy({
      lessons: parsed?.lessons || {},
      days: parsed?.days || {},
    });
    localStorage.removeItem(LEGACY_PROGRESS_KEY);
    legacyAvailable.value = false;
    show(`Đã nhập ${res.importedLessons} bài và ${res.importedDays} ngày hoạt động từ bản cũ.`);
  } catch (err: any) {
    show(errorMessage(err, 'Không nhập được tiến độ.'), 'error');
  } finally {
    importing.value = false;
  }
}
</script>

<template>
  <div v-if="!user">
    <section class="p-hero">
      <div>
        <p class="eyebrow">Kasio</p>
        <h1>Góc học tập nhỏ<br /><em>của bạn.</em></h1>
        <p class="lede">
          Một góc nhỏ để học nhiều chủ đề. Mỗi chủ đề có cách đọc riêng, còn tiến độ lưu chung trong tài khoản
          của bạn. Đăng nhập để mở nội dung.
        </p>
        <div class="p-hero-actions">
          <NuxtLink to="/register" class="portal-btn portal-btn--primary">
            <UiIcon name="sparkles" :size="15" />
            Tạo tài khoản
          </NuxtLink>
          <NuxtLink to="/login" class="portal-btn">
            <UiIcon name="user" :size="15" />
            Đăng nhập
          </NuxtLink>
        </div>
      </div>
      <aside class="p-hero-panel" aria-label="Các chủ đề">
        <span class="panel-kicker">Các chủ đề</span>
        <h2>Mỗi chủ đề có lối đọc riêng</h2>
        <div class="p-topic-preview">
          <span class="p-topic-glyph"><UiIcon name="layers" :size="20" /></span>
          <div>
            <strong>AI Engineering from Scratch</strong>
            <span>20 phase · 542 bài · 392 bộ quiz</span>
          </div>
        </div>
        <div class="p-topic-preview is-coming">
          <span class="p-topic-glyph"><UiIcon name="map" :size="20" /></span>
          <div>
            <strong>Chủ đề tiếp theo</strong>
            <span>Networking · AWS · Terraform · Kubernetes…</span>
          </div>
        </div>
      </aside>
    </section>

    <section class="p-feature-grid" aria-label="Tính năng">
      <article class="p-feature">
        <span class="p-feature-icon"><UiIcon name="book" :size="17" /></span>
        <h3>Bài học dễ đọc</h3>
        <p>Công thức KaTeX, code highlight Shiki, sơ đồ Mermaid, nút sao chép code và tài nguyên đi kèm từng bài.</p>
      </article>
      <article class="p-feature">
        <span class="p-feature-icon"><UiIcon name="check" :size="17" /></span>
        <h3>Tiến độ theo tài khoản</h3>
        <p>Đăng nhập trên thiết bị nào cũng thấy tiến độ từng bài, từng chương, chuỗi ngày học và lịch sử hoạt động.</p>
      </article>
      <article class="p-feature">
        <span class="p-feature-icon"><UiIcon name="search" :size="17" /></span>
        <h3>Tìm kiếm nội dung</h3>
        <p>Tìm theo tiêu đề, nội dung và thuật ngữ với FTS5, không gửi chỉ mục nội dung xuống trình duyệt.</p>
      </article>
    </section>
  </div>

  <div v-else>
    <header class="p-dash-head">
      <div>
        <p class="eyebrow">Bàn học của bạn</p>
        <h1>Chào {{ user.displayName || user.username }}, hôm nay học gì?</h1>
        <p>Chọn một chủ đề để vào giao diện học riêng. Tiến độ được lưu trên tài khoản của bạn.</p>
      </div>
      <NuxtLink to="/account" class="portal-btn portal-btn--ghost portal-btn--sm">
        <UiIcon name="user" :size="14" />
        Tài khoản
      </NuxtLink>
    </header>

    <div v-if="legacyAvailable && legacySummary" class="p-legacy-banner">
      <span>
        Tìm thấy tiến độ từ bản Astro cũ trong trình duyệt này:
        <strong>{{ legacySummary.lessons }} bài</strong> đã xong và <strong>{{ legacySummary.days }} ngày</strong> hoạt động.
      </span>
      <button type="button" class="portal-btn portal-btn--primary portal-btn--sm" :disabled="importing" @click="handleImportLegacy">
        <UiIcon name="upload" :size="14" />
        {{ importing ? 'Đang nhập…' : 'Nhập vào tài khoản' }}
      </button>
    </div>

    <section class="p-stat-row" aria-label="Tổng quan học tập">
      <div class="p-stat">
        <span>Chủ đề</span>
        <strong>{{ totals.topics }}</strong>
      </div>
      <div class="p-stat">
        <span>Bài đã hoàn thành</span>
        <strong>{{ totals.done }}</strong>
      </div>
      <div class="p-stat">
        <span>Tổng số bài</span>
        <strong>{{ totals.total }}</strong>
      </div>
      <div class="p-stat">
        <span>Ngày có hoạt động</span>
        <strong>{{ totals.activeDays }}</strong>
      </div>
    </section>

    <section aria-label="Danh sách chủ đề">
      <div v-if="topicCards.length" class="p-topic-grid">
        <article v-for="topic in topicCards" :key="topic.id" class="p-topic-card">
          <div class="p-topic-card-head">
            <span class="p-topic-glyph"><UiIcon name="layers" :size="20" /></span>
            <span class="chip">{{ topic.theme === 'kasio' ? 'Kasio Đêm' : 'Chủ đề' }}</span>
          </div>
          <div>
            <h2>{{ topic.title }}</h2>
            <p class="p-topic-desc">{{ topic.description }}</p>
          </div>
          <div class="p-topic-meta">
            <span class="chip">{{ topic.stats.sections }} {{ topic.sectionLabelPlural.toLowerCase() }}</span>
            <span class="chip">{{ topic.stats.lessons }} bài</span>
            <span class="chip">{{ Math.round(topic.stats.totalMinutes / 60) }} giờ</span>
            <span class="chip">{{ topic.stats.quizzes }} bộ quiz</span>
          </div>
          <div class="p-topic-progress">
            <div class="p-topic-progress-row">
              <span>Đã hoàn thành {{ topic.done }}/{{ topic.total }} bài</span>
              <strong>{{ topic.pct }}%</strong>
            </div>
            <div class="p-bar"><i :style="{ width: topic.pct + '%' }" /></div>
          </div>
          <div class="p-topic-card-foot">
            <span class="p-continue">
              <UiIcon name="play" :size="13" />
              {{ topic.continueLabel }}
            </span>
            <NuxtLink :to="topic.continueUrl" class="portal-btn portal-btn--primary portal-btn--sm">
              Vào học
              <UiIcon name="arrow-right" :size="14" />
            </NuxtLink>
          </div>
        </article>
      </div>
      <div v-else class="p-empty">Chưa có chủ đề nào. Hãy thêm content package vào thư mục topics/.</div>
    </section>
  </div>
</template>
