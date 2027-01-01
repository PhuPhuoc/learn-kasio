<script setup lang="ts">
const { user, logout } = useAuth();
const route = useRoute();
const authPage = computed(() => route.path === '/login' || route.path === '/register');

async function handleLogout() {
  await logout();
  await navigateTo('/login');
}
</script>

<template>
  <div class="portal">
    <header class="portal-top">
      <div class="portal-top-inner">
        <NuxtLink to="/" class="portal-brand" aria-label="Kasio — trang chủ">
          <span class="brand-mark"><UiIcon name="sparkles" :size="19" /></span>
          <span>
            <span class="portal-brand-name">KASIO</span>
            <span class="portal-brand-sub">Góc học tập nhỏ</span>
          </span>
        </NuxtLink>
        <nav class="portal-nav" aria-label="Tài khoản">
          <template v-if="user">
            <span class="portal-user">
              <UiIcon name="user" :size="14" />
              <span>Xin chào, <strong>{{ user.displayName || user.username }}</strong></span>
            </span>
            <button type="button" class="portal-btn portal-btn--ghost portal-btn--sm" @click="handleLogout">
              Đăng xuất
            </button>
          </template>
          <template v-else-if="!authPage">
            <NuxtLink to="/login" class="portal-btn portal-btn--ghost portal-btn--sm">Đăng nhập</NuxtLink>
            <NuxtLink to="/register" class="portal-btn portal-btn--primary portal-btn--sm">Đăng ký</NuxtLink>
          </template>
        </nav>
      </div>
    </header>

    <main class="portal-main">
      <slot />
    </main>

    <footer class="portal-footer">
      <div class="portal-footer-inner">
        <span>Kasio · Góc học tập nhỏ của bạn</span>
        <span>Nội dung yêu cầu đăng nhập · Tiến độ lưu trên SQLite</span>
      </div>
    </footer>
    <ToastHost />
  </div>
</template>
