<script setup lang="ts">
const route = useRoute();
const { user, logout } = useAuth();
const { topic } = await useAiTopic();
const { state: progress, load: loadProgress } = useProgress();
const { active, lightbox, closeModal, closeLightbox, openMap, openPalette } = useAiModals();
if (user.value) await loadProgress();

const collapsed = ref(false);
const railBody = ref<HTMLElement | null>(null);
const railEl = ref<HTMLElement | null>(null);
const gloss = ref<{ text: string; left: number; top: number } | null>(null);

function applyCollapsed(next: boolean) {
  document.documentElement.classList.toggle('rail-collapsed', next);
  if (railBody.value) {
    (railBody.value as any).inert = next;
    if (next) railBody.value.setAttribute('aria-hidden', 'true');
    else railBody.value.removeAttribute('aria-hidden');
  }
  try {
    localStorage.setItem('kasio-rail-collapsed', next ? '1' : '0');
  } catch {}
}

onMounted(() => {
  collapsed.value = document.documentElement.classList.contains('rail-collapsed');
  applyCollapsed(collapsed.value);
  document.addEventListener('keydown', onGlobalKeydown);
  document.addEventListener('mouseover', onGlossOver);
  document.addEventListener('mouseout', onGlossOut);
  document.addEventListener('focusin', onGlossFocusIn);
  document.addEventListener('focusout', onGlossFocusOut);
  window.addEventListener('scroll', onScroll, { passive: true });
  nextTick(revealActiveInRail);
});
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onGlobalKeydown);
  document.removeEventListener('mouseover', onGlossOver);
  document.removeEventListener('mouseout', onGlossOut);
  document.removeEventListener('focusin', onGlossFocusIn);
  document.removeEventListener('focusout', onGlossFocusOut);
  window.removeEventListener('scroll', onScroll);
});
watch(collapsed, (value) => applyCollapsed(value));
watch([active, lightbox], ([modal, box]) => {
  if (import.meta.client) document.body.classList.toggle('modal-open', Boolean(modal || box));
});
watch(
  () => route.fullPath,
  () => {
    closeModal();
    closeLightbox();
    gloss.value = null;
  }
);

function isEditable(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return Boolean(el?.closest?.('input, textarea, select, [contenteditable="true"]'));
}

function onGlobalKeydown(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openPalette();
    return;
  }
  if (e.key === 'Escape') {
    if (lightbox.value) closeLightbox();
    else if (active.value) closeModal();
    gloss.value = null;
    return;
  }
  if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditable(e.target)) {
    if (active.value || lightbox.value) return;
    e.preventDefault();
    openMap();
  }
}

function showGloss(el: HTMLElement) {
  const text = el.getAttribute('data-gloss') || '';
  if (!text) return;
  const rect = el.getBoundingClientRect();
  const width = Math.min(340, window.innerWidth - 24);
  const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
  const top = rect.bottom + 8 + 110 > window.innerHeight ? Math.max(10, rect.top - 118) : rect.bottom + 8;
  gloss.value = { text, left, top };
}
function onGlossOver(e: MouseEvent) {
  const el = (e.target as HTMLElement | null)?.closest?.('.gloss') as HTMLElement | null;
  if (el) showGloss(el);
}
function onGlossOut(e: MouseEvent) {
  const el = (e.target as HTMLElement | null)?.closest?.('.gloss');
  if (!el) return;
  const related = e.relatedTarget as Node | null;
  if (related && el.contains(related)) return;
  gloss.value = null;
}
function onGlossFocusIn(e: FocusEvent) {
  const el = (e.target as HTMLElement | null)?.closest?.('.gloss') as HTMLElement | null;
  if (el) showGloss(el);
}
function onGlossFocusOut(e: FocusEvent) {
  if ((e.target as HTMLElement | null)?.closest?.('.gloss')) gloss.value = null;
}
function onScroll() {
  if (gloss.value) gloss.value = null;
}

async function handleLogout() {
  await logout();
  closeModal();
  closeLightbox();
  await navigateTo('/login');
}

const isLesson = computed(() => Boolean(route.params.lesson));
const activeSectionId = computed(() => (route.params.section as string) || null);

const stats = computed(() => (topic.value ? topicStats(topic.value, progress.value) : { done: 0, total: 0, pct: 0, complete: false, remainingMin: 0 }));
const remainingLabel = computed(() => {
  if (stats.value.complete) return 'Đã xong toàn bộ lộ trình';
  return `~${formatHours(stats.value.remainingMin)} còn lại`;
});
const percentLabel = computed(() => formatPercent(stats.value.pct));
const continueTarget = computed(() => (topic.value ? continueInfo(topic.value, progress.value) : null));
const resumeTarget = computed(() => {
  if (!topic.value) return null;
  const last = progress.value.lastLesson;
  if (!last || last.topicId !== topic.value.id) return null;
  for (const s of topic.value.sections) {
    for (const l of s.lessons) {
      if ((l.uid || `${s.id}/${l.id}`) === last.lessonId) {
        return { route: topicLessonRoute(topic.value.id, s.id, l.id), title: l.title };
      }
    }
  }
  return null;
});

const regionBlocks = computed(() => {
  const t = topic.value;
  if (!t) return [];
  const entries = progress.value.lessons?.[t.id] || {};
  return t.regions.map((r) => ({
    ...r,
    sectionList: r.sections
      .map((id) => t.sections.find((s) => s.id === id))
      .filter(Boolean)
      .map((s: any) => {
        const lessons = (s.lessons || []).map((l: any) => {
          const entry = entries[l.uid || `${s.id}/${l.id}`];
          return {
            ...l,
            done: Boolean(entry?.completedAt),
            visited: Boolean(entry?.visitedAt) && !entry?.completedAt,
          };
        });
        return { ...s, lessons, stats: sectionStats(s, t.id, progress.value) };
      }),
  }));
});

const resumeSectionId = computed(() => continueTarget.value?.section?.id || topic.value?.sections?.[0]?.id || null);
const expandedSectionId = ref<string | null>(null);

function toggleSection(sectionId: string) {
  expandedSectionId.value = expandedSectionId.value === sectionId ? null : sectionId;
}
function isCurrentLesson(sectionId: string, lessonId: string) {
  return route.params.section === sectionId && route.params.lesson === lessonId;
}
function revealActiveInRail() {
  if (!import.meta.client) return;
  if (document.documentElement.classList.contains('rail-collapsed')) return;
  const rail = railEl.value;
  if (!rail) return;
  const target =
    rail.querySelector<HTMLElement>('.rail-lesson.is-current') ||
    rail.querySelector<HTMLElement>('.rail-section.is-active .rail-section-head');
  if (!target) return;
  const railRect = rail.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const topGuard = 80;
  const bottomGuard = 40;
  if (targetRect.top >= railRect.top + topGuard && targetRect.bottom <= railRect.bottom - bottomGuard) return;
  const targetCenter = targetRect.top + targetRect.height / 2;
  const desiredTop = railRect.top + railRect.height * 0.38;
  rail.scrollTop += targetCenter - desiredTop;
}

watch(
  () => activeSectionId.value,
  (sectionId) => {
    if (sectionId) expandedSectionId.value = sectionId;
    else if (!expandedSectionId.value) expandedSectionId.value = resumeSectionId.value;
    if (import.meta.client) nextTick(revealActiveInRail);
  },
  { immediate: true }
);
watch(
  () => [route.params.section, route.params.lesson],
  () => {
    if (import.meta.client) nextTick(revealActiveInRail);
  }
);

const totalLessonsLabel = computed(() => new Intl.NumberFormat('vi-VN').format(stats.value.total || topic.value?.stats.lessons || 0));
const hoursLabel = computed(() => new Intl.NumberFormat('vi-VN').format(Math.round((topic.value?.stats.totalMinutes || 0) / 60)));
</script>

<template>
  <div class="topic-ai-root">
    <a class="skip-link" href="#main">Bỏ qua điều hướng</a>
    <aside ref="railEl" class="rail" id="site-rail" aria-label="Điều hướng AI Engineering">
      <div class="rail-head">
        <NuxtLink to="/" class="brand" aria-label="Kasio — trang chủ">
          <span class="brand-mark"><UiIcon name="sparkles" :size="20" /></span>
          <span class="brand-text">
            <span class="brand-name">KASIO</span>
            <span class="brand-sub">Học AI · {{ totalLessonsLabel }} bài</span>
          </span>
        </NuxtLink>
        <button
          type="button"
          class="rail-toggle"
          aria-controls="site-rail"
          :aria-expanded="collapsed ? 'false' : 'true'"
          :aria-label="collapsed ? 'Mở thanh menu' : 'Đóng thanh menu'"
          :title="collapsed ? 'Mở thanh menu' : 'Đóng thanh menu (thu gọn)'"
          @click="collapsed = !collapsed"
        >
          <span class="icon-close"><UiIcon name="panel-left-close" :size="17" /></span>
          <span class="icon-open"><UiIcon name="panel-left-open" :size="17" /></span>
        </button>
      </div>

      <div ref="railBody" class="rail-body">
        <div class="rail-progress">
          <div class="rail-progress-row">
            <span class="rail-progress-count"><strong>{{ stats.done }}</strong>/{{ totalLessonsLabel }} bài học</span>
            <span class="rail-progress-pct">{{ percentLabel }}</span>
          </div>
          <div
            class="bar"
            role="progressbar"
            :aria-valuenow="Math.round(stats.pct)"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-label="`Tiến độ toàn khóa: ${stats.done}/${stats.total} bài`"
          >
            <i :style="{ width: Math.min(stats.pct, 100) + '%' }" />
          </div>
          <small class="rail-progress-note">{{ remainingLabel }}</small>
        </div>

        <nav class="rail-nav" aria-label="Khám phá">
          <NuxtLink class="rail-link" :to="`/topics/${topic?.id || 'ai-engineering'}`" :aria-current="route.path === `/topics/${topic?.id || 'ai-engineering'}` ? 'page' : undefined">
            <UiIcon name="layers" :size="17" />
            Tổng quan
          </NuxtLink>
          <button type="button" class="rail-link" @click="openMap">
            <UiIcon name="map" :size="17" />
            Bản đồ sao
            <kbd>M</kbd>
          </button>
          <button type="button" class="rail-link" @click="openPalette">
            <UiIcon name="search" :size="17" />
            Tìm bài học
            <kbd>⌘K</kbd>
          </button>
        </nav>

        <div class="rail-regions">
          <div v-for="region in regionBlocks" :key="region.id" class="rail-region" :style="{ '--reg': `var(--${region.sectionList[0]?.color || region.color || 'accent'})` }">
            <div class="rail-region-head">
              <span class="region-dot" />
              {{ region.name }}
            </div>
            <ul class="rail-section-list">
              <li
                v-for="s in region.sectionList"
                :key="s.id"
                class="rail-section"
                :class="{ 'is-active': activeSectionId === s.id, 'is-open': expandedSectionId === s.id }"
                :style="{ '--reg': `var(--${s.color || region.color || 'accent'})` }"
              >
                <div class="rail-section-head">
                  <NuxtLink
                    class="rail-section-link"
                    :to="`/topics/${topic?.id || 'ai-engineering'}/sections/${s.id}`"
                    :title="`${s.title} · ${s.stats.done}/${s.stats.total} bài`"
                  >
                    <span class="rail-section-name">{{ topic?.sectionLabel || 'Phase' }} {{ s.numLabel }} · {{ s.short }}</span>
                    <span class="rail-section-count">{{ s.stats.done }}/{{ s.stats.total }}</span>
                  </NuxtLink>
                  <button
                    type="button"
                    class="rail-section-toggle"
                    :aria-expanded="expandedSectionId === s.id ? 'true' : 'false'"
                    :aria-controls="`rail-sec-${s.id}`"
                    :aria-label="`${expandedSectionId === s.id ? 'Thu gọn' : 'Mở'} ${topic?.sectionLabel || 'phase'} ${s.numLabel}: ${s.short}`"
                    @click="toggleSection(s.id)"
                  >
                    <UiIcon name="chevron-right" :size="14" />
                  </button>
                </div>
                <div class="rail-section-bar bar" aria-hidden="true"><i :style="{ width: Math.min(s.stats.pct, 100) + '%' }" /></div>
                <ul v-if="expandedSectionId === s.id" :id="`rail-sec-${s.id}`" class="rail-lessons">
                  <li v-for="l in s.lessons" :key="l.id">
                    <NuxtLink
                      class="rail-lesson"
                      :class="{ 'is-current': isCurrentLesson(s.id, l.id), 'is-done': l.done, 'is-visited': l.visited }"
                      :to="topicLessonRoute(topic?.id || 'ai-engineering', s.id, l.id)"
                      :aria-current="isCurrentLesson(s.id, l.id) ? 'page' : undefined"
                    >
                      <span class="rail-lesson-num">{{ l.numLabel }}</span>
                      <span class="rail-lesson-dot" aria-hidden="true">
                        <UiIcon v-if="l.done" name="check" :size="9" :stroke="2.4" />
                      </span>
                      <span class="rail-lesson-body">
                        <span class="rail-lesson-title">{{ l.title }}</span>
                        <span class="rail-lesson-time">
                          <UiIcon name="clock" :size="11" />
                          {{ formatMinutes(l.durationMin) }}
                        </span>
                      </span>
                      <span class="visually-hidden">{{ l.done ? ' — đã học xong' : l.visited ? ' — đã đọc' : '' }}</span>
                    </NuxtLink>
                  </li>
                </ul>
              </li>
            </ul>
          </div>
        </div>

        <div class="rail-foot">
          <NuxtLink v-if="resumeTarget" class="rail-resume" :to="resumeTarget.route">
            <span class="rail-resume-kicker">Đọc tiếp</span>
            <span class="rail-resume-title">{{ resumeTarget.title }}</span>
            <span class="bar"><i :style="{ width: Math.min(stats.pct, 100) + '%' }" /></span>
          </NuxtLink>
          <div v-if="user" class="rail-user">
            <NuxtLink to="/account" class="rail-user-name" :title="'Tài khoản ' + user.username">
              <UiIcon name="user" :size="14" />
              <span>{{ user.displayName || user.username }}</span>
            </NuxtLink>
            <button type="button" class="rail-logout" title="Đăng xuất" aria-label="Đăng xuất" @click="handleLogout">
              <UiIcon name="logout" :size="15" />
            </button>
          </div>
          <p class="rail-meta">
            {{ topic?.stats.sections || 0 }} {{ (topic?.sectionLabelPlural || 'phase').toLowerCase() }} · {{ hoursLabel }} giờ<br />
            Tiến độ lưu trên tài khoản của bạn.
          </p>
        </div>
      </div>
    </aside>

    <header class="mobilebar">
      <NuxtLink class="mobile-brand" :to="`/topics/${topic?.id || 'ai-engineering'}`">KASIO <span>ĐÊM</span></NuxtLink>
      <div class="mobile-actions">
        <button type="button" class="icon-btn" aria-label="Tìm bài học" @click="openPalette">
          <UiIcon name="search" :size="17" />
        </button>
        <button type="button" class="mobile-progress" aria-label="Mở bản đồ sao và tiến độ" @click="openMap">
          <span class="ring" :style="{ '--p': stats.pct }"><i /></span>
          <span>{{ percentLabel }}</span>
        </button>
      </div>
    </header>

    <div class="shell">
      <main id="main" class="page" :class="{ 'page--lesson': isLesson }">
        <slot />
      </main>
    </div>

    <AiStarMap v-if="active === 'map' && topic" :topic="topic" />
    <AiCommandPalette v-if="active === 'palette' && topic" :topic="topic" />
    <AiLightbox />

    <div v-if="gloss" class="gloss-tip" role="tooltip" :style="{ left: gloss.left + 'px', top: gloss.top + 'px' }">
      <span class="gloss-tip-kicker">Chú thích</span>
      <span>{{ gloss.text }}</span>
    </div>

    <ToastHost />
  </div>
</template>
