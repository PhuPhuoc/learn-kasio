<script setup lang="ts">
interface SearchResult {
  topicId: string;
  sectionId: string;
  lessonId: string;
  page: string;
  title: string;
  lessonTitle: string;
  sectionTitle: string;
  sectionNum?: string;
  topicTitle: string;
  snippet: string;
  route: string;
}

interface PaletteItem {
  kind: 'action' | 'result';
  key: string;
  title: string;
  sub?: string;
  phase?: string;
  route?: string;
  run?: () => void;
  icon?: string;
  snippet?: string;
}

import type { AiTopic } from '../composables/useAiTopic';
const props = defineProps<{ topic: AiTopic }>();
const topic = computed(() => props.topic);
const { closeModal, openMap } = useAiModals();
const inputEl = ref<HTMLInputElement | null>(null);
const query = ref('');
const results = ref<SearchResult[]>([]);
const loading = ref(false);
const selected = ref(0);
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let requestSeq = 0;

const quickActions = computed<PaletteItem[]>(() => {
  const items: PaletteItem[] = [];
  if (topic.value) {
    items.push({
      kind: 'action', key: 'continue', icon: 'play', title: 'Về tổng quan AI Engineering',
      sub: `${topic.value.stats.sections} ${topic.value.sectionLabelPlural.toLowerCase()} · ${topic.value.stats.lessons} bài`,
      run: () => navigateTo(`/topics/${topic.value!.id}`),
    });
    items.push({
      kind: 'action', key: 'map', icon: 'map', title: 'Mở bản đồ sao', sub: 'Xem toàn bộ lộ trình và tiến độ',
      run: () => openMap(),
    });
  }
  items.push({
    kind: 'action', key: 'home', icon: 'layers', title: 'Trang chủ tài khoản', sub: 'Danh sách chủ đề và tổng quan',
    run: () => navigateTo('/'),
  });
  return items;
});

const items = computed<PaletteItem[]>(() => {
  const q = query.value.trim();
  if (q.length < 2) return quickActions.value;
  return results.value.map((r, i) => {
    const isExtra = r.page !== 'main';
    return {
      kind: 'result' as const,
      key: `${r.route}-${r.page}-${i}`,
      title: isExtra ? r.title : r.lessonTitle,
      sub: isExtra
        ? `${r.lessonTitle} · ${r.sectionTitle} · trang đọc thêm`
        : `${r.topicTitle} · ${r.sectionTitle}`,
      phase: isExtra ? '＋' : (r.sectionNum || '§'),
      route: r.route + (isExtra ? `?extra=${encodeURIComponent(r.page.replace(/^extra:/, ''))}` : ''),
      snippet: snippetHtml(r),
    };
  });
});

const totalCount = computed(() => (query.value.trim().length < 2 ? quickActions.value.length : results.value.length));

watch(selected, () => {
  // keep selection in range when results change
});
watch(items, () => {
  if (selected.value >= items.value.length) selected.value = 0;
});

function escHtml(s: string) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function snippetHtml(result: SearchResult) {
  const escaped = escHtml(result.snippet || '');
  return escaped.replace(/\[\[/g, '<mark>').replace(/\]\]/g, '</mark>');
}

function runSearch() {
  const q = query.value.trim();
  if (q.length < 2) {
    results.value = [];
    loading.value = false;
    return;
  }
  const seq = ++requestSeq;
  loading.value = true;
  $fetch<{ results: SearchResult[] }>('/api/search', { query: { q } })
    .then((res) => {
      if (seq !== requestSeq) return;
      results.value = res.results || [];
      selected.value = 0;
    })
    .catch(() => {
      if (seq === requestSeq) results.value = [];
    })
    .finally(() => {
      if (seq === requestSeq) loading.value = false;
    });
}

watch(query, () => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(runSearch, 160);
});

function move(delta: number) {
  const len = items.value.length;
  if (!len) return;
  selected.value = (selected.value + delta + len) % len;
  nextTick(() => {
    document.querySelector('.palette-item.is-selected')?.scrollIntoView({ block: 'nearest' });
  });
}

async function activate(index?: number) {
  const item = items.value[index ?? selected.value];
  if (!item) return;
  if (item.kind === 'action') {
    closeModal();
    await item.run?.();
  } else if (item.route) {
    closeModal();
    await navigateTo(item.route);
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    move(1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    move(-1);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    activate();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    closeModal();
  }
}

onMounted(() => {
  nextTick(() => {
    inputEl.value?.focus();
    inputEl.value?.select();
  });
  document.addEventListener('keydown', onKeydown, true);
});
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown, true);
  if (debounceTimer) clearTimeout(debounceTimer);
});
</script>

<template>
  <div class="modal palette-modal" id="palette">
    <div class="modal-backdrop" @click="closeModal" />
    <div class="palette-panel" role="dialog" aria-modal="true" aria-label="Tìm bài học">
      <div class="palette-input-row">
        <UiIcon name="search" :size="19" />
        <input
          ref="inputEl"
          v-model="query"
          type="text"
          role="combobox"
          :aria-expanded="true"
          aria-autocomplete="list"
          aria-controls="palette-results"
          placeholder="Tìm bài học, phase, thuật ngữ…"
          autocomplete="off"
          spellcheck="false"
        />
        <kbd>Esc</kbd>
      </div>
      <div class="palette-results" id="palette-results" role="listbox" aria-label="Kết quả tìm kiếm">
        <div class="palette-group-label">
          {{ query.trim().length < 2 ? 'Hành động' : loading ? 'Đang tìm…' : `Bài học phù hợp · ${totalCount}` }}
        </div>
        <div v-if="loading && !items.length" class="palette-empty">Đang tìm…</div>
        <button
          v-for="(item, idx) in items"
          :key="item.key"
          type="button"
          class="palette-item"
          :class="{ 'is-selected': idx === selected }"
          role="option"
          :aria-selected="idx === selected"
          @mouseenter="selected = idx"
          @click="activate(idx)"
        >
          <span v-if="item.kind === 'action'" class="pi-icon"><UiIcon :name="item.icon || 'layers'" :size="15" /></span>
          <span v-else class="pi-phase">{{ item.phase }}</span>
          <span class="pi-main">
            <span class="pi-title">{{ item.title }}</span>
            <span v-if="item.sub" class="pi-sub">{{ item.sub }}</span>
            <span
              v-if="item.snippet"
              class="pi-snippet"
              v-html="item.snippet"
            />
          </span>
          <kbd class="pi-kbd">↵</kbd>
        </button>
        <div v-if="query.trim().length >= 2 && !loading && !items.length" class="palette-empty">
          Không tìm thấy bài phù hợp với “{{ query.trim() }}”.<br />
          Thử từ khoá ngắn hơn hoặc mở bản đồ sao từ thanh bên.
        </div>
        <div v-if="query.trim().length >= 2 && !loading && results.length" class="palette-foot-hint" style="padding: 8px 14px; color: var(--faint); font-size: 11.5px">
          Kết quả từ chỉ mục FTS5 phía server.
        </div>
      </div>
      <div class="palette-foot">
        <span><kbd>↑</kbd><kbd>↓</kbd> chọn</span>
        <span><kbd>↵</kbd> mở</span>
        <span><kbd>Esc</kbd> đóng</span>
        <span class="palette-note">Gõ để tìm trong {{ topic?.stats.lessons || 0 }} bài</span>
      </div>
    </div>
  </div>
</template>
