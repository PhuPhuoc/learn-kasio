<script setup lang="ts">
import type { AiTopic } from '../composables/useAiTopic';
const props = defineProps<{ topic: AiTopic }>();
const topic = computed(() => props.topic);
const { state: progress } = useProgress();
const { closeModal } = useAiModals();

const selectedId = ref<string | null>(null);
const selected = computed(() => topic.value?.sections.find((s) => s.id === selectedId.value) || null);

const NODES = [
  { x: 110, y: 150 }, { x: 235, y: 95 }, { x: 330, y: 195 }, { x: 215, y: 275 },
  { x: 480, y: 120 }, { x: 590, y: 70 }, { x: 650, y: 190 },
  { x: 820, y: 130 }, { x: 905, y: 240 }, { x: 825, y: 355 }, { x: 690, y: 285 },
  { x: 690, y: 455 }, { x: 815, y: 520 }, { x: 610, y: 555 }, { x: 495, y: 470 },
  { x: 355, y: 520 }, { x: 235, y: 455 }, { x: 115, y: 520 }, { x: 60, y: 400 }, { x: 205, y: 360 },
];

function nodePos(index: number) {
  const hit = index >= 0 ? NODES[index] : undefined;
  if (hit) return hit;
  const angle = (index * 137.5 * Math.PI) / 180;
  return { x: 480 + Math.cos(angle) * 280, y: 300 + Math.sin(angle) * 200 };
}

function smoothPath(points: { x: number; y: number }[]) {
  const first = points[0];
  if (!first) return '';
  if (points.length === 1) return `M ${first.x} ${first.y}`;
  let d = `M ${first.x} ${first.y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p0 = points[i - 1] ?? p1;
    const p3 = points[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x} ${p2.y}`;
  }
  return d;
}

const regionBlocks = computed(() => {
  const t = topic.value;
  if (!t) return [];
  return t.regions.map((r) => {
    const secs = r.sections.map((id) => t.sections.find((s) => s.id === id)).filter(Boolean) as any[];
    return {
      ...r,
      sectionList: secs,
      positions: secs.map((s) => nodePos(t.sections.findIndex((x) => x.id === s.id))),
    };
  });
});

const regionPaths = computed(() =>
  regionBlocks.value.map((r) => ({
    id: r.id,
    color: r.color,
    d: smoothPath(r.positions),
  }))
);

const links = computed(() => {
  const out: { d: string }[] = [];
  const regs = regionBlocks.value;
  for (let i = 0; i < regs.length - 1; i++) {
    const regA = regs[i];
    const regB = regs[i + 1];
    if (!regA || !regB) continue;
    const a = regA.sectionList.at(-1);
    const b = regB.sectionList[0];
    if (!a || !b) continue;
    const ia = topic.value!.sections.findIndex((s) => s.id === a.id);
    const ib = topic.value!.sections.findIndex((s) => s.id === b.id);
    const p1 = nodePos(ia);
    const p2 = nodePos(ib);
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2 - 46;
    out.push({ d: `M ${p1.x} ${p1.y} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p2.x} ${p2.y}` });
  }
  return out;
});

const nodes = computed(() => {
  const t = topic.value;
  if (!t) return [];
  return t.sections.map((s, i) => {
    const pos = nodePos(i);
    const stats = sectionStats(s, t.id, progress.value);
    return {
      section: s,
      x: ((pos.x / 960) * 100).toFixed(2) + '%',
      y: ((pos.y / 600) * 100).toFixed(2) + '%',
      size: Math.round(46 + Math.min(18, Math.max(0, (s.lessonCount - 10) * 0.22))) + 'px',
      stats,
    };
  });
});

const selectedStats = computed(() => {
  if (!selected.value || !topic.value) return { done: 0, total: 0, pct: 0, complete: false };
  return sectionStats(selected.value, topic.value.id, progress.value);
});
const selectedLessons = computed(() => selected.value?.lessons || []);
const overall = computed(() => (topic.value ? topicStats(topic.value, progress.value) : { done: 0, total: 0, pct: 0 }));
</script>

<template>
  <div v-if="topic" class="modal kasio-modal" id="kasio">
    <div class="modal-backdrop" @click="closeModal" />
    <section class="kasio-panel" role="dialog" aria-modal="true" aria-labelledby="kasio-title">
      <header class="kasio-head">
        <div>
          <p class="eyebrow">{{ topic.stats.sections }} {{ topic.sectionLabelPlural.toLowerCase() }} · {{ topic.regions.length }} vùng</p>
          <h2 id="kasio-title">Bản đồ sao</h2>
        </div>
        <div class="kasio-head-stats">
          <span><strong>{{ overall.done }}</strong>/{{ overall.total }} bài</span>
          <span class="chip chip--success">{{ Math.round(overall.pct) }}%</span>
        </div>
        <button type="button" class="icon-btn" aria-label="Đóng bản đồ" @click="closeModal">
          <UiIcon name="x" :size="18" />
        </button>
      </header>

      <div class="kasio-body">
        <div class="kasio-mapwrap">
          <div class="kasio-map" :data-selected-region="selectedId || undefined" style="--reg: var(--accent)">
            <svg class="kasio-lines" viewBox="0 0 960 600" aria-hidden="true">
              <path v-for="(l, i) in links" :key="i" class="kasio-link" :d="l.d" />
              <path
                v-for="r in regionPaths"
                :key="r.id"
                class="kasio-path"
                :data-region="r.id"
                :d="r.d"
                :style="{ stroke: `var(--${r.color})` }"
              />
            </svg>
            <button
              v-for="n in nodes"
              :key="n.section.id"
              type="button"
              class="kasio-node"
              :class="{ 'is-selected': selectedId === n.section.id, 'is-complete': n.stats.complete }"
              :style="{
                '--x': n.x,
                '--y': n.y,
                '--reg': `var(--${n.section.color || 'c1'})`,
                '--size': n.size,
              }"
              :aria-label="`${topic.sectionLabel} ${n.section.numLabel}: ${n.section.title} — ${n.section.lessonCount} bài`"
              @click="selectedId = n.section.id"
            >
              <span class="kasio-node-ring" :style="{ '--p': n.stats.pct }">
                <span class="kasio-node-num">{{ n.section.numLabel }}</span>
              </span>
              <span class="kasio-node-label">{{ n.section.short }}</span>
            </button>
          </div>
          <div class="kasio-legend">
            <span v-for="r in regionBlocks" :key="r.id" :style="{ '--reg': `var(--${r.color})` }">
              <i />{{ r.name }}
            </span>
          </div>
        </div>

        <div class="kasio-index">
          <section
            v-for="r in regionBlocks"
            :key="r.id"
            class="kasio-index-region"
            :style="{ '--reg': `var(--${r.color})` }"
          >
            <h3>
              <span class="region-dot" />
              {{ r.name }}
              <span>{{ r.range }}</span>
            </h3>
            <ul class="kasio-index-list">
              <li v-for="s in r.sectionList" :key="s.id">
                <NuxtLink
                  class="kasio-index-link"
                  :to="`/topics/${topic.id}/sections/${s.id}`"
                  :style="{ '--reg': `var(--${s.color || r.color})` }"
                  @click="closeModal"
                >
                  <span class="ring" :style="{ '--p': sectionStats(s, topic.id, progress).pct }">
                    <span class="idx-num">{{ s.numLabel }}</span>
                  </span>
                  <span class="idx-title">{{ s.title }}</span>
                  <span class="idx-meta">{{ s.lessonCount }} bài</span>
                </NuxtLink>
              </li>
            </ul>
          </section>
        </div>

        <aside class="kasio-side" aria-live="polite">
          <div v-if="!selected" class="kasio-side-empty">
            <p class="eyebrow eyebrow--muted">Chọn một chòm sao</p>
            <h3>Đi lang thang trên bầu trời</h3>
            <p>Bấm vào một {{ topic.sectionLabel.toLowerCase() }} trên bản đồ để xem các bài học, tiến độ và mở {{ topic.sectionLabel.toLowerCase() }} đó.</p>
            <ul class="kasio-region-list">
              <li v-for="r in regionBlocks" :key="r.id" :style="{ '--reg': `var(--${r.color})` }">
                <span class="region-dot" />
                {{ r.name }}
                <span>{{ r.range }}</span>
              </li>
            </ul>
          </div>
          <div v-else>
            <div class="kasio-side-head">
              <p class="eyebrow eyebrow--muted" :style="{ color: `var(--${selected.color || 'accent'})` }">
                {{ topic.sectionLabel }} {{ selected.numLabel }} · {{ selected.region }}
              </p>
              <h3>{{ selected.title }}</h3>
              <p class="kasio-side-desc">{{ selected.description }}</p>
            </div>
            <div class="kasio-side-progress">
              <div class="bar"><i :style="{ width: selectedStats.pct + '%' }" /></div>
              <span>{{ selectedStats.done }}/{{ selectedStats.total }} bài · {{ Math.round(selectedStats.pct) }}%</span>
            </div>
            <div class="kasio-side-actions">
              <NuxtLink class="btn btn--primary btn--sm" :to="`/topics/${topic.id}/sections/${selected.id}`" @click="closeModal">
                Mở {{ topic.sectionLabel.toLowerCase() }}
                <UiIcon name="arrow-right" :size="13" />
              </NuxtLink>
            </div>
            <ul class="kasio-lessons">
              <li v-for="l in selectedLessons" :key="l.id">
                <NuxtLink
                  class="kasio-lesson"
                  :class="{ 'is-done': isLessonDone(progress, topic.id, l.uid) }"
                  :to="`/topics/${topic.id}/sections/${selected.id}/lessons/${l.id}`"
                  @click="closeModal"
                >
                  <span class="al-status"><UiIcon :name="isLessonDone(progress, topic.id, l.uid) ? 'check' : 'book'" :size="12" /></span>
                  <span class="al-title">{{ l.numLabel }} · {{ l.title }}</span>
                  <span class="al-time">{{ formatMinutes(l.durationMin) }}</span>
                </NuxtLink>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </section>
  </div>
</template>
