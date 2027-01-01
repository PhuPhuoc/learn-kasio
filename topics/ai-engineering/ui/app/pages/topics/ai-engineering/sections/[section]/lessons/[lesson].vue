<script setup lang="ts">
definePageMeta({ layout: 'topic-ai' });

const route = useRoute();
const router = useRouter();
const { topic } = await useAiTopic();
const { load, toggleComplete, recordVisit, isCompleted } = useProgress();
await load();
const { openLightbox } = useAiModals();
const { show } = useToast();

const sectionId = computed(() => String(route.params.section || ''));
const lessonId = computed(() => String(route.params.lesson || ''));
const headers = import.meta.server ? useRequestHeaders(['cookie']) : undefined;
const { data: detailData } = await useAsyncData(
  `ai-lesson:${sectionId.value}:${lessonId.value}`,
  () => $fetch<any>(`/api/topics/ai-engineering/sections/${sectionId.value}/lessons/${lessonId.value}`, { headers })
);
if (!detailData.value) {
  throw createError({ statusCode: 404, statusMessage: 'Không tìm thấy bài học.', fatal: true });
}
const detail = computed(() => detailData.value!);
const t = computed(() => topic.value!);
const lesson = computed(() => detail.value.lesson);
const section = computed(() => detail.value.section);
const region = computed(() => t.value.regions.find((r) => r.id === section.value.region) || null);

useHead(() => ({
  title: `${lesson.value.title} — ${section.value.short} · AI Engineering`,
  meta: [{ name: 'description', content: lesson.value.summary || `${lesson.value.title} — ${section.value.title}` }],
}));

const tabs = computed(() => {
  const base = [{ id: 'main', title: 'Nội dung', html: detail.value.html, toc: detail.value.toc }];
  const extras = (detail.value.extras || []).map((e: any) => ({ id: e.id, title: e.title, html: e.html, toc: e.toc }));
  return [...base, ...extras];
});
const activeTab = ref('main');
watch(
  () => route.query.extra,
  (extra) => {
    const id = typeof extra === 'string' ? extra : '';
    activeTab.value = id && tabs.value.some((tab) => tab.id === id) ? id : 'main';
  },
  { immediate: true }
);
const active = computed(() => tabs.value.find((tab) => tab.id === activeTab.value) || tabs.value[0]);
const tocItems = computed(() => (active.value?.toc || []).filter((item: any) => item.level === 2 || item.level === 3));

function selectTab(id: string) {
  activeTab.value = id;
  const query = { ...route.query };
  if (id === 'main') delete query.extra;
  else query.extra = id;
  router.replace({ query, hash: route.hash });
}

const done = computed(() => isCompleted('ai-engineering', lesson.value.uid));
const completeBusy = ref(false);
const autoCompletedFor = ref<string | null>(null);

async function updateCompletion(next: boolean, auto = false) {
  if (completeBusy.value) return;
  completeBusy.value = true;
  try {
    await toggleComplete('ai-engineering', lesson.value.uid, next);
    if (next) show(auto ? 'Đã tự đánh dấu hoàn thành vì bạn đã đọc hết bài.' : 'Đã đánh dấu hoàn thành bài học.');
    else show('Đã bỏ đánh dấu hoàn thành.');
  } catch (err: any) {
    if (auto) autoCompletedFor.value = null;
    show(errorMessage(err, 'Không cập nhật được tiến độ.'), 'error');
  } finally {
    completeBusy.value = false;
  }
}
function toggleDone() {
  updateCompletion(!done.value);
}
function maybeAutoComplete(maxScroll: number) {
  if (maxScroll <= 240 || window.scrollY < maxScroll - 2) return;
  if (done.value || completeBusy.value) return;
  const uid = lesson.value.uid;
  if (autoCompletedFor.value === uid) return;
  autoCompletedFor.value = uid;
  void updateCompletion(true, true);
}

onMounted(() => {
  recordVisit('ai-engineering', lesson.value.uid).catch(() => {});
});

interface ResourceFile {
  p: string;
  size: number;
  preview?: boolean;
}

interface ResourcePreview {
  language: string;
  langLabel: string;
  lines: number;
  html: string;
}

const resourceGroups = computed(() => {
  const groups = new Map<string, any[]>();
  for (const f of detail.value.resources?.files || []) {
    const first = f.p.includes('/') ? f.p.split('/')[0] : '';
    const key = first === 'code' ? 'code' : first === 'outputs' ? 'outputs' : 'other';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(f);
  }
  const meta: Record<string, { label: string; order: number }> = {
    code: { label: 'Mã thực hành', order: 1 },
    outputs: { label: 'Mẫu kèm theo', order: 2 },
    other: { label: 'Tệp khác', order: 3 },
  };
  return [...groups.entries()]
    .map(([key, items]) => ({ key, ...meta[key], items }))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
});

function resourceHref(rel: string) {
  return `/api/resources/${t.value.id}/${section.value.id}/${lesson.value.id}/${encodePath(rel)}`;
}

// ---------- in-page resource viewer ----------
const activeResource = ref<ResourceFile | null>(null);
const resourcePreview = ref<ResourcePreview | null>(null);
const resourceStatus = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');
const resourceError = ref('');
const resourceViewerRef = ref<HTMLElement | null>(null);
let resourceAbort: AbortController | null = null;
let resourceSeq = 0;
let resourceTrigger: HTMLElement | null = null;

async function loadResourcePreview(file: ResourceFile) {
  const seq = ++resourceSeq;
  if (resourceAbort) resourceAbort.abort();
  const controller = new AbortController();
  resourceAbort = controller;
  resourcePreview.value = null;
  resourceError.value = '';
  resourceStatus.value = 'loading';
  try {
    const res = await $fetch<ResourcePreview>(resourceHref(file.p), {
      query: { preview: '1' },
      signal: controller.signal,
    });
    if (seq !== resourceSeq) return;
    resourcePreview.value = res;
    resourceStatus.value = 'ready';
    await nextTick();
    const el = resourceViewerRef.value;
    if (el && el.getBoundingClientRect().top > window.innerHeight - 140) {
      el.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'nearest',
      });
    }
  } catch (err: any) {
    if (seq !== resourceSeq || controller.signal.aborted) return;
    resourceStatus.value = 'error';
    resourceError.value = errorMessage(err, 'Không tải được nội dung tệp.');
  } finally {
    if (resourceAbort === controller) resourceAbort = null;
  }
}

function openResource(file: ResourceFile, event?: Event) {
  resourceTrigger = (event?.currentTarget as HTMLElement | null) || null;
  activeResource.value = file;
  void loadResourcePreview(file);
}

function retryResource() {
  if (activeResource.value) void loadResourcePreview(activeResource.value);
}

function closeResource() {
  resourceSeq++;
  if (resourceAbort) {
    resourceAbort.abort();
    resourceAbort = null;
  }
  activeResource.value = null;
  resourcePreview.value = null;
  resourceStatus.value = 'idle';
  resourceError.value = '';
  const trigger = resourceTrigger;
  resourceTrigger = null;
  nextTick(() => trigger?.focus());
}

function resourceSourceText() {
  const root = resourceViewerRef.value?.querySelector('.res-code pre');
  if (!root) return '';
  const lines = Array.from(root.querySelectorAll('.line'));
  if (lines.length) return lines.map((line) => line.textContent || '').join('\n');
  return root.textContent || '';
}

function copyResource(event: Event) {
  const text = resourceSourceText();
  if (!text) return;
  void copyText(text, event.currentTarget as HTMLElement | null);
}

watch(() => lesson.value.uid, () => {
  resourceSeq++;
  if (resourceAbort) {
    resourceAbort.abort();
    resourceAbort = null;
  }
  activeResource.value = null;
  resourcePreview.value = null;
  resourceStatus.value = 'idle';
  resourceError.value = '';
  resourceTrigger = null;
});
onBeforeUnmount(() => {
  resourceSeq++;
  if (resourceAbort) resourceAbort.abort();
});

// ---------- reading progress & TOC scroll spy ----------
const proseRef = ref<HTMLElement | null>(null);
const tocTrack = ref<HTMLElement | null>(null);
const tocOverflow = ref({ left: false, right: false });
const readingScale = ref(0);
const activeHeading = ref('');
let ticking = false;
let userScrolled = false;
let lastScrollY = 0;
let scrollGuardUntil = 0;

function markUserScroll() {
  userScrolled = true;
  scrollGuardUntil = 0;
}
function onLessonWheel(e: WheelEvent) {
  if (e.defaultPrevented || e.ctrlKey || e.deltaY <= 0) return;
  markUserScroll();
}
function onLessonTouchMove() {
  markUserScroll();
}
function onLessonKeydown(e: KeyboardEvent) {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const target = e.target as HTMLElement | null;
  if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  if (e.key === ' ' && target?.closest?.('button, a, [role="button"]')) return;
  if (e.key === ' ' && e.shiftKey) return;
  if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'End' || e.key === ' ' || e.key === 'Spacebar') {
    markUserScroll();
  }
}
function onLessonPointerDown(e: PointerEvent) {
  const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
  if (scrollbarWidth > 0 && e.clientX >= window.innerWidth - scrollbarWidth && e.target === document.documentElement) {
    markUserScroll();
  }
}
function onLessonAnchorClick(e: MouseEvent) {
  const link = (e.target as Element | null)?.closest?.('a[href^="#"]');
  if (!link || (link.getAttribute('href') || '').length <= 1) return;
  userScrolled = false;
  scrollGuardUntil = performance.now() + 1200;
}
function handleLessonScroll() {
  const y = window.scrollY;
  if (y > lastScrollY + 1 && performance.now() >= scrollGuardUntil) userScrolled = true;
  lastScrollY = y;
  updateScroll();
}
function updateScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    readingScale.value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
    if (userScrolled) maybeAutoComplete(max);
    const headings = proseRef.value ? Array.from(proseRef.value.querySelectorAll('h2[id], h3[id]')) : [];
    let current = '';
    for (const h of headings) {
      if (h.getBoundingClientRect().top <= 130) current = h.id;
      else break;
    }
    if (headings.length && max > 0 && window.scrollY >= max - 2) {
      const last = headings[headings.length - 1];
      if (last) current = last.id;
    }
    activeHeading.value = current || (headings[0]?.id || '');
  });
}
function scrollActiveTocStep() {
  if (!import.meta.client) return;
  const track = tocTrack.value;
  if (!track) return;
  const el = track.querySelector<HTMLElement>('.toc-step.is-active');
  if (!el) return;
  const trackRect = track.getBoundingClientRect();
  const elRect = el.getBoundingClientRect();
  if (elRect.left >= trackRect.left + 8 && elRect.right <= trackRect.right - 8) return;
  const target = track.scrollLeft + (elRect.left - trackRect.left) - (trackRect.width - elRect.width) / 2;
  track.scrollTo({
    left: Math.max(0, target),
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
}
function updateTocOverflow() {
  const track = tocTrack.value;
  if (!track) return;
  const max = track.scrollWidth - track.clientWidth;
  tocOverflow.value = {
    left: track.scrollLeft > 2,
    right: max > 2 && track.scrollLeft < max - 2,
  };
}
watch(activeHeading, () => nextTick(() => {
  scrollActiveTocStep();
  updateTocOverflow();
}));
onMounted(() => {
  lastScrollY = window.scrollY;
  scrollGuardUntil = performance.now() + 350;
  updateScroll();
  nextTick(updateTocOverflow);
  window.addEventListener('scroll', handleLessonScroll, { passive: true });
  window.addEventListener('wheel', onLessonWheel, { passive: true });
  window.addEventListener('touchmove', onLessonTouchMove, { passive: true });
  window.addEventListener('keydown', onLessonKeydown);
  document.addEventListener('pointerdown', onLessonPointerDown, { passive: true });
  document.addEventListener('click', onLessonAnchorClick, true);
  window.addEventListener('resize', updateScroll);
  window.addEventListener('resize', updateTocOverflow);
});
onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleLessonScroll);
  window.removeEventListener('wheel', onLessonWheel);
  window.removeEventListener('touchmove', onLessonTouchMove);
  window.removeEventListener('keydown', onLessonKeydown);
  document.removeEventListener('pointerdown', onLessonPointerDown);
  document.removeEventListener('click', onLessonAnchorClick, true);
  window.removeEventListener('resize', updateScroll);
  window.removeEventListener('resize', updateTocOverflow);
});
watch(() => lesson.value.uid, () => {
  userScrolled = false;
  autoCompletedFor.value = null;
  if (import.meta.client) {
    lastScrollY = window.scrollY;
    scrollGuardUntil = performance.now() + 350;
  }
  updateScroll();
});

// ---------- markdown interactions: copy, lightbox, diagrams ----------
let mermaidPromise: Promise<any> | null = null;
async function getMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then((mod: any) => {
      const mermaid = mod.default || mod;
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: 'base',
        fontFamily: 'Be Vietnam Pro, sans-serif',
        themeVariables: {
          darkMode: true,
          background: '#1A2131',
          primaryColor: '#2C3852',
          primaryTextColor: '#F2EFE9',
          primaryBorderColor: '#52617F',
          lineColor: '#AEB8CC',
          secondaryColor: '#303A52',
          tertiaryColor: '#1F2637',
          fontSize: '14px',
        },
      });
      return mermaid;
    });
  }
  return mermaidPromise;
}

let diagramRun = 0;
async function renderDiagrams() {
  if (!import.meta.client) return;
  const root = proseRef.value;
  if (!root) return;
  const figures = Array.from(root.querySelectorAll<HTMLElement>('[data-diagram]'));
  if (!figures.length) return;
  const run = ++diagramRun;
  let mermaid: any;
  try {
    mermaid = await getMermaid();
  } catch {
    return;
  }
  let idx = 0;
  for (const fig of figures) {
    const canvas = fig.querySelector('.diagram-canvas') as HTMLElement | null;
    const src = fig.querySelector('.diagram-src')?.textContent || '';
    if (!canvas || canvas.querySelector('svg') || canvas.dataset.rendering === '1') continue;
    canvas.dataset.rendering = '1';
    try {
      const result = await mermaid.render(`mmd-${run}-${idx++}`, src);
      if (run !== diagramRun) return;
      canvas.innerHTML = result.svg;
      canvas.dataset.ready = '1';
    } catch (err: any) {
      if (run !== diagramRun) return;
      const pre = document.createElement('pre');
      pre.className = 'diagram-error';
      pre.textContent = `Không vẽ được sơ đồ: ${err?.message || 'lỗi cú pháp Mermaid'}`;
      canvas.replaceChildren(pre);
    } finally {
      delete canvas.dataset.rendering;
    }
  }
}

async function copyText(text: string, btn: HTMLElement | null, doneLabel = 'Đã sao chép') {
  let ok = false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      ok = true;
    }
  } catch {
    ok = false;
  }
  if (!ok) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
  }
  if (!ok) {
    show('Không sao chép được — hãy chọn văn bản thủ công.', 'error');
    return;
  }
  if (btn) {
    const label = btn.querySelector('.copy-label');
    const original = label ? label.textContent : btn.textContent;
    if (label) label.textContent = doneLabel;
    else if (btn.classList.contains('mini-btn')) {
      const prev = btn.textContent;
      btn.textContent = doneLabel;
      setTimeout(() => { btn.textContent = prev; }, 1500);
    }
    btn.classList.add('is-copied');
    setTimeout(() => {
      if (label && original) label.textContent = original;
      btn.classList.remove('is-copied');
    }, 1600);
  }
  show('Đã sao chép vào bộ nhớ tạm.');
}

function onProseClick(e: MouseEvent) {
  const target = e.target as HTMLElement | null;
  if (!target) return;

  const copyBtn = target.closest('[data-copy-code]') as HTMLElement | null;
  if (copyBtn) {
    const figure = copyBtn.closest('.codeblock');
    const code = figure?.querySelector('.code-body pre')?.textContent || '';
    copyText(code, copyBtn);
    return;
  }
  const diagCopy = target.closest('[data-diagram-copy]') as HTMLElement | null;
  if (diagCopy) {
    const figure = diagCopy.closest('.diagram');
    const code = figure?.querySelector('.diagram-src')?.textContent || '';
    copyText(code, diagCopy);
    return;
  }
  const diagZoom = target.closest('[data-diagram-zoom]') as HTMLElement | null;
  if (diagZoom) {
    const svg = diagZoom.closest('.diagram')?.querySelector('.diagram-canvas svg');
    if (svg) openLightbox({ html: svg.outerHTML, caption: 'Sơ đồ minh hoạ — bấm để phóng to' });
    return;
  }
  const lb = target.closest('[data-lightbox]') as HTMLElement | null;
  if (lb) {
    const img = lb.querySelector('img');
    if (img) openLightbox({ src: img.getAttribute('src') || '', caption: lb.getAttribute('data-caption') || img.alt || '' });
    return;
  }
  if (target.matches('img.zoomable')) {
    openLightbox({ src: target.getAttribute('src') || '', caption: target.getAttribute('alt') || '' });
  }
}

watch(
  () => [activeTab.value, active.value?.html],
  () => {
    activeHeading.value = '';
    nextTick(() => {
      renderDiagrams();
      updateScroll();
      if (tocTrack.value) tocTrack.value.scrollLeft = 0;
      updateTocOverflow();
    });
  }
);
onMounted(() => {
  nextTick(renderDiagrams);
});
</script>

<template>
  <div>
    <div class="reading-progress" aria-hidden="true">
      <span :style="{ transform: `scaleX(${readingScale})` }" />
    </div>
    <div class="lesson-layout" :style="{ '--reg': `var(--${section.color})` }">
      <article class="lesson-main">
        <nav
          v-if="tocItems.length"
          class="toc-steps"
          :class="{ 'has-overflow-left': tocOverflow.left, 'has-overflow-right': tocOverflow.right }"
          aria-label="Mục lục bài học"
        >
          <span class="toc-steps-label">
            <UiIcon name="list" :size="14" />
            <span>Mục lục</span>
          </span>
          <div ref="tocTrack" class="toc-steps-track" @scroll.passive="updateTocOverflow">
            <a
              v-for="(item, index) in tocItems"
              :key="item.id"
              class="toc-step"
              :class="[`lvl-${item.level}`, { 'is-active': activeHeading === item.id }]"
              :href="`#${item.id}`"
              :aria-current="activeHeading === item.id ? 'location' : undefined"
            >
              <span class="toc-step-marker" aria-hidden="true">{{ Number(index) + 1 }}</span>
              <span class="toc-step-text">{{ item.text }}</span>
            </a>
          </div>
        </nav>
        <header class="lesson-header">
          <nav class="crumbs" aria-label="Breadcrumb">
            <NuxtLink :to="`/topics/${t.id}`">Tổng quan</NuxtLink>
            <span class="sep">/</span>
            <NuxtLink :to="`/topics/${t.id}/sections/${section.id}`">
              {{ t.sectionLabel }} {{ section.numLabel }} · {{ section.short }}
            </NuxtLink>
            <span class="sep">/</span>
            <span>{{ t.lessonLabel }} {{ lesson.numLabel }}</span>
          </nav>
          <p class="eyebrow" :style="{ color: `var(--${section.color})` }">
            {{ t.sectionLabel }} {{ section.numLabel }} · {{ region?.name }}
          </p>
          <h1>{{ lesson.title }}</h1>
          <p v-if="lesson.summary" class="lesson-summary">{{ lesson.summary }}</p>
          <div class="lesson-meta-row">
            <span v-if="lesson.type" class="chip">{{ lesson.type }}</span>
            <span v-if="lesson.language" class="chip">{{ lesson.language }}</span>
            <span class="chip"><UiIcon name="clock" :size="13" /> {{ formatMinutes(lesson.durationMin) }}</span>
            <span v-if="lesson.prereq" class="chip">Tiên quyết · {{ lesson.prereq }}</span>
          </div>
          <div class="lesson-actions-row">
            <button
              type="button"
              class="complete-btn"
              :class="{ 'is-done': done }"
              :aria-pressed="done ? 'true' : 'false'"
              :disabled="completeBusy"
              title="Đánh dấu bài này đã học xong (tự động khi cuộn hết bài)"
              @click="toggleDone"
            >
              <span class="cb-check" aria-hidden="true"><UiIcon name="check" :size="12" /></span>
              <span>{{ done ? 'Đã học xong' : 'Đánh dấu đã học xong' }}</span>
            </button>
            <a
              v-if="lesson.originalUrl"
              class="btn btn--ghost btn--sm"
              :href="lesson.originalUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              <UiIcon name="external" :size="14" /> Bản gốc tiếng Anh
            </a>
            <a v-if="detail.resources?.files?.length" class="btn btn--ghost btn--sm" href="#tai-nguyen">
              <UiIcon name="book" :size="14" /> Mã &amp; mẫu kèm theo
            </a>
            <a v-if="detail.quiz?.questions?.length" class="btn btn--ghost btn--sm" href="#quiz">
              <UiIcon name="check" :size="14" /> Tự kiểm tra ({{ detail.quiz.questions.length }})
            </a>
          </div>
          <p class="complete-hint">Mẹo: cuộn hết nội dung bài cũng sẽ tự đánh dấu hoàn thành.</p>
          <div v-if="tabs.length > 1" class="lesson-tabs" role="tablist" aria-label="Trang trong bài">
            <button
              v-for="tab in tabs"
              :key="tab.id"
              type="button"
              role="tab"
              class="lesson-tab"
              :class="{ 'is-active': tab.id === activeTab }"
              :aria-selected="tab.id === activeTab"
              @click="selectTab(tab.id)"
            >
              {{ tab.title }}
            </button>
          </div>
        </header>

        <div
          ref="proseRef"
          class="prose"
          v-html="active.html"
          @click="onProseClick"
        />

        <QuizPanel
          v-if="activeTab === 'main' && detail.quiz?.questions?.length"
          :questions="detail.quiz.questions"
          :note="`${detail.quiz.questions.length} câu hỏi gốc tiếng Anh từ khoá học.`"
        />

        <section v-if="activeTab === 'main' && detail.resources?.files?.length" class="lesson-resources" aria-label="Tài nguyên bài học">
          <details class="res-card" id="tai-nguyen">
            <summary>
              Mã thực hành &amp; mẫu kèm theo
              <span class="res-count">{{ detail.resources.files.length }} tệp</span>
            </summary>
            <div v-for="group in resourceGroups" :key="group.key" class="res-group">
              <div class="res-group-title"><UiIcon name="layers" :size="12" /> {{ group.label }}</div>
              <ul class="res-files">
                <li v-for="f in group.items" :key="f.p">
                  <button
                    v-if="f.preview"
                    type="button"
                    class="res-file res-file--action"
                    :class="{ 'is-active': activeResource?.p === f.p }"
                    :aria-expanded="activeResource?.p === f.p ? 'true' : 'false'"
                    aria-controls="res-viewer"
                    @click="openResource(f, $event)"
                  >
                    <UiIcon name="code" :size="13" class="res-file-icon" />
                    <span class="res-path">{{ f.p }}</span>
                    <span class="res-size">{{ humanSize(f.size) }}</span>
                  </button>
                  <a
                    v-else
                    class="res-file"
                    :href="resourceHref(f.p)"
                    target="_blank"
                    rel="noopener noreferrer"
                    :title="`Mở ${f.p} trong tab mới`"
                  >
                    <UiIcon name="external" :size="12" class="res-file-icon" />
                    <span class="res-path">{{ f.p }}</span>
                    <span class="res-size">{{ humanSize(f.size) }}</span>
                  </a>
                </li>
              </ul>
            </div>
            <div
              v-if="activeResource"
              id="res-viewer"
              ref="resourceViewerRef"
              class="res-viewer"
              role="region"
              :aria-label="`Xem trực tiếp ${activeResource.p}`"
            >
              <div class="res-viewer-bar">
                <div class="res-viewer-head">
                  <span class="res-viewer-icon" aria-hidden="true"><UiIcon name="code" :size="15" /></span>
                  <div class="res-viewer-titles">
                    <span class="res-viewer-path" :title="activeResource.p">{{ activeResource.p }}</span>
                    <div class="res-viewer-meta">
                      <span v-if="resourcePreview" class="res-badge">{{ resourcePreview.langLabel }}</span>
                      <span v-if="resourcePreview">{{ resourcePreview.lines }} dòng</span>
                      <span>{{ humanSize(activeResource.size) }}</span>
                    </div>
                  </div>
                </div>
                <div class="res-viewer-actions">
                  <button
                    v-if="resourceStatus === 'ready'"
                    type="button"
                    class="copy-btn res-copy-btn"
                    @click="copyResource"
                  >
                    <UiIcon name="copy" :size="13" />
                    <span class="copy-label">Sao chép</span>
                  </button>
                  <a
                    class="res-icon-btn"
                    :href="resourceHref(activeResource.p)"
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Mở tệp gốc trong tab mới"
                    aria-label="Mở tệp gốc trong tab mới"
                  >
                    <UiIcon name="external" :size="15" />
                  </a>
                  <button
                    type="button"
                    class="res-icon-btn"
                    title="Đóng xem trước"
                    aria-label="Đóng xem trước"
                    @click="closeResource"
                  >
                    <UiIcon name="x" :size="16" />
                  </button>
                </div>
              </div>
              <div class="res-viewer-body">
                <div v-if="resourceStatus === 'loading'" class="res-state">
                  <span class="res-state-dot" aria-hidden="true" />
                  Đang tải nội dung tệp…
                </div>
                <div v-else-if="resourceStatus === 'error'" class="res-state res-state--error">
                  <span>{{ resourceError }}</span>
                  <div class="res-state-actions">
                    <button type="button" class="res-mini-btn" @click="retryResource">Thử lại</button>
                    <a class="res-mini-btn" :href="resourceHref(activeResource.p)" target="_blank" rel="noopener noreferrer">Mở tệp gốc</a>
                  </div>
                </div>
                <div v-else-if="resourcePreview" class="res-code" v-html="resourcePreview.html" />
              </div>
            </div>
          </details>
        </section>

        <nav v-if="detail.prev || detail.next" class="lesson-nav" :class="{ 'lesson-nav--one': !(detail.prev && detail.next) }" aria-label="Bài trước và bài sau">
          <NuxtLink v-if="detail.prev" :to="topicLessonRoute(t.id, section.id, detail.prev.id)">
            <span class="ln-arrow"><UiIcon name="arrow-left" :size="18" /></span>
            <span><small>Bài trước</small><strong>{{ detail.prev.numLabel }} · {{ detail.prev.title }}</strong></span>
          </NuxtLink>
          <NuxtLink v-if="detail.next" class="ln-next" :to="topicLessonRoute(t.id, section.id, detail.next.id)">
            <span class="ln-arrow"><UiIcon name="arrow-right" :size="18" /></span>
            <span><small>Bài sau</small><strong>{{ detail.next.numLabel }} · {{ detail.next.title }}</strong></span>
          </NuxtLink>
        </nav>

        <footer class="site-footer">
          <span>{{ t.sectionLabel }} {{ section.numLabel }} · {{ t.lessonLabel }} {{ lesson.numLabel }}/{{ section.lessonCount }}</span>
          <NuxtLink :to="`/topics/${t.id}/sections/${section.id}`">← Danh sách {{ t.sectionLabel.toLowerCase() }}</NuxtLink>
        </footer>
      </article>
    </div>
  </div>
</template>
