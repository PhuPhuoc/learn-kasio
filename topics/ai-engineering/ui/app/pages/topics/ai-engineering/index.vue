<script setup lang="ts">
definePageMeta({ layout: 'topic-ai' });
useHead({ title: 'AI Engineering — Kasio Đêm' });

const route = useRoute();
const { topic } = await useAiTopic();
const { state: progress, load, importLegacy } = useProgress();
await load();
const { openMap, openPalette } = useAiModals();
const { show } = useToast();

const t = computed(() => topic.value!);
const stats = computed(() => (t.value ? topicStats(t.value, progress.value) : { done: 0, total: 0, pct: 0, complete: false, remainingMin: 0 }));
const percentLabel = computed(() => formatPercent(stats.value.pct));
const remainingLabel = computed(() => (stats.value.complete ? 'Đã xong toàn bộ lộ trình' : `~${formatHours(stats.value.remainingMin)} còn lại`));
const continueTarget = computed(() => (t.value ? continueInfo(t.value, progress.value) : null));
const totalLessonsLabel = computed(() => new Intl.NumberFormat('vi-VN').format(stats.value.total));

const regionBlocks = computed(() => {
  if (!t.value) return [];
  return t.value.regions.map((r) => {
    const phaseList = r.sections.map((id) => t.value!.sections.find((s) => s.id === id)).filter(Boolean) as any[];
    const rs = regionStats(r, t.value!, progress.value);
    return { ...r, phaseList, stats: rs, color: phaseList[0]?.color || r.color || 'c1' };
  });
});

const totalQuizQuestions = computed(() => t.value?.stats.quizQuestions || 0);

function continuePct() {
  const target = continueTarget.value;
  if (!target) return 'Chưa bắt đầu';
  if (stats.value.complete) return 'Đã hoàn thành';
  const s = sectionStats(target.section, t.value.id, progress.value);
  return `${formatPercent(s.pct)} ${t.value.sectionLabel.toLowerCase()} này`;
}

// Heatmap 12 tháng (Thứ Hai -> Chủ Nhật, 53 tuần)
const heatmap = computed(() => {
  const days = progress.value.days || {};
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayK = dayKey(today);
  const dow = (today.getDay() + 6) % 7;
  const currentMonday = new Date(today);
  currentMonday.setDate(today.getDate() - dow);
  const start = new Date(currentMonday);
  start.setDate(currentMonday.getDate() - 52 * 7);
  const weeks = 53;
  const cells: { classes: string; tip: string }[] = [];
  const labels: { w: number; text: string }[] = [];
  let lastMonth = -1;
  let lastLabelW = -10;
  for (let w = 0; w < weeks; w++) {
    const monday = new Date(start);
    monday.setDate(start.getDate() + w * 7);
    if (monday.getMonth() !== lastMonth) {
      lastMonth = monday.getMonth();
      if (w > 0 && w - lastLabelW >= 3) {
        labels.push({ w, text: `T${monday.getMonth() + 1}` });
        lastLabelW = w;
      }
    }
    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setDate(start.getDate() + w * 7 + d);
      const key = dayKey(date);
      const future = date > today;
      const entry = days[key];
      const v = entry?.visits || 0;
      const c = entry?.completions || 0;
      const count = v + c;
      const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 7 ? 3 : 4;
      let tip = date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
      if (future) tip = '';
      else if (count === 0) tip += ' · chưa có hoạt động';
      else {
        const parts: string[] = [];
        if (v) parts.push(`${v} lượt mở bài`);
        if (c) parts.push(`${c} bài hoàn thành`);
        tip += ' · ' + parts.join(', ');
      }
      cells.push({
        classes: `lvl-${level}${future ? ' is-future' : ''}${key === todayK ? ' is-today' : ''}`,
        tip,
      });
    }
  }
  return { cells, labels };
});

const streak = computed(() => computeStreak(progress.value.days));
const activeDays = computed(() => activeDaysCount(progress.value.days));

function exportProgress() {
  const payload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    lessons: progress.value.lessons,
    days: progress.value.days,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'kasio-progress.json';
  a.click();
  URL.revokeObjectURL(url);
  show('Đã xuất tiến độ ra kasio-progress.json');
}

const importingFile = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

async function onImportFile(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  importingFile.value = true;
  try {
    const parsed = JSON.parse(await file.text());
    const res = await importLegacy({
      lessons: parsed?.lessons || {},
      days: parsed?.days || {},
    });
    show(`Đã nhập ${res.importedLessons} bài và ${res.importedDays} ngày hoạt động.`);
  } catch (err: any) {
    show(errorMessage(err, 'Không đọc được tệp tiến độ.'), 'error');
  } finally {
    importingFile.value = false;
  }
}
</script>

<template>
  <div v-if="t">
    <section class="dash-hero">
      <div class="dash-hero-copy">
        <p class="eyebrow">Kasio Đêm · AI Engineering</p>
        <h1>Học AI Engineering <em>từng bước.</em></h1>
        <p class="lede">
          Từ nền tảng toán học đến tác nhân tự trị: {{ t.stats.sections }} {{ t.sectionLabelPlural.toLowerCase() }},
          {{ t.stats.lessons }} bài viết tiếng Việt, {{ t.stats.quizQuestions }} câu quiz và tài nguyên đi kèm —
          tất cả trên một bản đồ có tiến độ của riêng bạn.
        </p>
        <div class="hero-actions">
          <NuxtLink v-if="continueTarget" class="btn btn--primary" :to="continueTarget.route">
            <UiIcon name="play" :size="15" />
            {{ stats.done > 0 ? 'Tiếp tục học' : 'Bắt đầu học' }}
          </NuxtLink>
          <button type="button" class="btn" @click="openMap">
            <UiIcon name="map" :size="16" />
            Bản đồ sao
          </button>
          <button type="button" class="btn btn--ghost" @click="openPalette">
            <UiIcon name="search" :size="16" />
            Tìm bài học
            <kbd>⌘K</kbd>
          </button>
        </div>
        <dl class="hero-stats">
          <div>
            <dt>Bài học</dt>
            <dd>{{ t.stats.lessons }}</dd>
          </div>
          <div>
            <dt>{{ t.sectionLabel }} · vùng</dt>
            <dd>{{ t.stats.sections }} · {{ t.regions.length }}</dd>
          </div>
          <div>
            <dt>Thời lượng ước tính</dt>
            <dd>~{{ t.stats.totalHours }} giờ</dd>
          </div>
          <div>
            <dt>Quiz tự kiểm tra</dt>
            <dd>{{ t.stats.quizQuestions }}</dd>
          </div>
        </dl>
      </div>

      <div class="hero-ring-wrap">
        <div class="ring ring--hero" :style="{ '--p': stats.pct }">
          <div class="hero-ring-inner">
            <strong>{{ percentLabel }}</strong>
            <span>đã hoàn thành</span>
            <small>{{ stats.done }}/{{ totalLessonsLabel }} bài</small>
          </div>
        </div>
        <p class="hero-ring-note">{{ remainingLabel }}</p>
      </div>
    </section>

    <section v-if="continueTarget" class="continue-card" aria-label="Tiếp tục học">
      <div class="continue-main">
        <p class="eyebrow">{{ stats.done > 0 ? 'Học tiếp' : 'Bắt đầu' }}</p>
        <h2>{{ continueTarget.lesson.title }}</h2>
        <p class="continue-meta">
          {{ t.sectionLabel }} {{ continueTarget.section.numLabel }} · {{ continueTarget.section.short }} · {{ formatMinutes(continueTarget.lesson.durationMin) }}
        </p>
      </div>
      <div class="continue-actions">
        <span class="continue-pct">{{ continuePct() }}</span>
        <NuxtLink class="btn btn--primary" :to="continueTarget.route">
          Đọc tiếp
          <UiIcon name="arrow-right" :size="15" />
        </NuxtLink>
      </div>
    </section>

    <section v-for="region in regionBlocks" :key="region.id" class="region-section" :style="{ '--reg': `var(--${region.color})` }">
      <header class="region-head">
        <span class="region-dot" />
        <div>
          <h2>{{ region.name }} <span class="region-range">{{ region.range }}</span></h2>
          <p>{{ region.blurb }}</p>
        </div>
        <span class="region-count">{{ region.stats.done }}/{{ region.stats.total }} bài</span>
      </header>
      <div class="phase-grid">
        <NuxtLink
          v-for="p in region.phaseList"
          :key="p.id"
          class="phase-card"
          :to="`/topics/${t.id}/sections/${p.id}`"
          :style="{ '--reg': `var(--${p.color})` }"
        >
          <div class="phase-card-top">
            <span class="ring phase-card-ring" :style="{ '--p': sectionStats(p, t.id, progress).pct }">
              <span class="phase-card-num">{{ p.numLabel }}</span>
            </span>
            <div class="phase-card-titles">
              <h3>{{ p.title }}</h3>
              <p>{{ p.short }} · {{ p.lessonCount }} bài</p>
            </div>
          </div>
          <p class="phase-card-blurb">{{ p.description || region.blurb }}</p>
          <div class="phase-card-foot">
            <div class="bar"><i :style="{ width: sectionStats(p, t.id, progress).pct + '%' }" /></div>
            <div class="phase-card-meta">
              <span>{{ sectionStats(p, t.id, progress).done }}/{{ p.lessonCount }} bài</span>
              <span>~{{ formatHours(p.minutes) }}</span>
            </div>
          </div>
        </NuxtLink>
      </div>
    </section>

    <section class="activity-card" aria-label="Hoạt động học tập">
      <header class="activity-head">
        <div>
          <p class="eyebrow">Nhịp học tập</p>
          <h2>Hoạt động 12 tháng qua</h2>
        </div>
        <div class="activity-stats">
          <span class="chip"><UiIcon name="flame" :size="14" /> Chuỗi <strong>{{ streak }}</strong> ngày</span>
          <span class="chip"><strong>{{ activeDays }}</strong> ngày có hoạt động</span>
        </div>
      </header>
      <div class="heatmap-scroll">
        <div class="heatmap-wrap">
          <div class="heatmap-months" style="grid-template-columns: repeat(53, 11px); gap: 3px">
            <span v-for="l in heatmap.labels" :key="l.w + l.text" :style="{ gridColumn: l.w + 1 }">{{ l.text }}</span>
          </div>
          <div class="heatmap-body">
            <div class="heatmap-days" aria-hidden="true">
              <span /><span>T2</span><span /><span>T4</span><span /><span>T6</span><span />
            </div>
            <div class="heatmap-grid" role="img" aria-label="Biểu đồ hoạt động học tập 12 tháng qua">
              <i v-for="(cell, idx) in heatmap.cells" :key="idx" class="hm-cell" :class="cell.classes" :title="cell.tip || undefined" />
            </div>
          </div>
        </div>
      </div>
      <footer class="activity-foot">
        <div class="heatmap-legend">
          <span>Ít</span>
          <i class="hm-cell lvl-0" /><i class="hm-cell lvl-1" /><i class="hm-cell lvl-2" /><i class="hm-cell lvl-3" /><i class="hm-cell lvl-4" />
          <span>Nhiều</span>
        </div>
        <div class="data-actions">
          <button type="button" class="btn btn--ghost btn--sm" @click="exportProgress">
            <UiIcon name="download" :size="14" /> Xuất tiến độ
          </button>
          <button type="button" class="btn btn--ghost btn--sm" :disabled="importingFile" @click="fileInput?.click()">
            <UiIcon name="upload" :size="14" /> {{ importingFile ? 'Đang nhập…' : 'Nhập tiến độ' }}
            <input ref="fileInput" type="file" accept="application/json,.json" hidden @change="onImportFile" />
          </button>
        </div>
      </footer>
    </section>

    <footer class="site-footer">
      <span>
        Kasio Đêm · Bản tiếng Việt của
        <a href="https://github.com/rohitg00/ai-engineering-from-scratch" target="_blank" rel="noopener noreferrer">AI Engineering from Scratch</a>.
      </span>
      <span>Tiến độ lưu trên tài khoản của bạn.</span>
    </footer>
  </div>
</template>
