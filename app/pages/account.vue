<script setup lang="ts">
definePageMeta({ layout: 'default' });
useHead({ title: 'Tài khoản — Kasio' });
const { user, logout } = useAuth();
const { state: progress, load } = useProgress();
const { show } = useToast();
if (!user.value) await navigateTo({ path: '/login', query: { redirect: '/account' } });
if (user.value) await load();

const lessonCount = computed(() =>
  Object.values(progress.value.lessons || {}).reduce(
    (sum, topicMap) => sum + Object.values(topicMap).filter((e) => e.completedAt).length,
    0
  )
);
const activeDays = computed(() => activeDaysCount(progress.value.days));

async function handleLogout() {
  await logout();
  await navigateTo('/login');
}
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
</script>

<template>
  <div v-if="user">
    <header class="p-dash-head">
      <div>
        <p class="eyebrow">Tài khoản</p>
        <h1>{{ user.displayName || user.username }}</h1>
        <p>Tên đăng nhập: <strong>{{ user.username }}</strong> · Tài khoản cục bộ trên server này.</p>
      </div>
      <button type="button" class="portal-btn portal-btn--ghost portal-btn--sm" @click="handleLogout">
        <UiIcon name="logout" :size="14" /> Đăng xuất
      </button>
    </header>

    <section class="p-stat-row">
      <div class="p-stat">
        <span>Bài đã hoàn thành</span>
        <strong>{{ lessonCount }}</strong>
      </div>
      <div class="p-stat">
        <span>Ngày có hoạt động</span>
        <strong>{{ activeDays }}</strong>
      </div>
      <div class="p-stat">
        <span>Chuỗi ngày học</span>
        <strong>{{ computeStreak(progress.days) }}</strong>
      </div>
      <div class="p-stat">
        <span>Chủ đề đang có</span>
        <strong>{{ Object.keys(progress.lessons || {}).length || 1 }}</strong>
      </div>
    </section>

    <section class="p-hero-panel" style="max-width: 680px">
      <span class="panel-kicker">Bảo mật tài khoản</span>
      <h2>Thông tin đăng nhập</h2>
      <p style="color: var(--muted); font-size: 13.5px; line-height: 1.65; margin-bottom: 16px">
        Tài khoản dùng username và mật khẩu, không có email khôi phục. Nếu quên mật khẩu, quản trị viên
        có thể reset trực tiếp trên server bằng lệnh CLI. Passkey (WebAuthn) sẽ được bổ sung ở giai đoạn sau.
      </p>
      <div style="display: flex; flex-wrap: wrap; gap: 10px">
        <button type="button" class="portal-btn" @click="exportProgress">
          <UiIcon name="download" :size="14" /> Xuất tiến độ JSON
        </button>
        <NuxtLink to="/" class="portal-btn portal-btn--ghost">
          <UiIcon name="layers" :size="14" /> Về bàn học
        </NuxtLink>
      </div>
    </section>
  </div>
</template>
