<script setup lang="ts">
definePageMeta({ layout: 'default' });
useHead({ title: 'Đăng nhập — Kasio' });
const { user, login } = useAuth();
const route = useRoute();
const target = computed(() => {
  const r = route.query.redirect;
  return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : '/';
});
if (user.value) await navigateTo(target.value);

const username = ref('');
const password = ref('');
const error = ref('');
const loading = ref(false);

async function submit() {
  if (loading.value) return;
  error.value = '';
  if (!username.value.trim() || !password.value) {
    error.value = 'Nhập tên đăng nhập và mật khẩu.';
    return;
  }
  loading.value = true;
  try {
    await login(username.value.trim(), password.value);
    await navigateTo(target.value);
  } catch (err: any) {
    error.value = errorMessage(err, 'Đăng nhập không thành công.');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="p-auth-wrap">
    <div class="p-auth-card">
      <p class="eyebrow">Kasio</p>
      <h1>Đăng nhập</h1>
      <p class="p-auth-sub">Đăng nhập để mở tài liệu và tiếp tục tiến độ học của riêng bạn.</p>
      <form @submit.prevent="submit">
        <div v-if="error" class="p-error" role="alert">{{ error }}</div>
        <div class="p-field">
          <label for="login-username">Tên đăng nhập</label>
          <input id="login-username" v-model="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required />
        </div>
        <div class="p-field">
          <label for="login-password">Mật khẩu</label>
          <input id="login-password" v-model="password" type="password" autocomplete="current-password" required />
        </div>
        <button type="submit" class="portal-btn portal-btn--primary p-submit" :disabled="loading">
          <UiIcon name="user" :size="15" />
          {{ loading ? 'Đang đăng nhập…' : 'Đăng nhập' }}
        </button>
      </form>
      <p class="p-auth-foot">
        Chưa có tài khoản? <NuxtLink :to="{ path: '/register', query: route.query }">Đăng ký</NuxtLink>
      </p>
      <p class="p-auth-foot" style="margin-top:6px;color:var(--faint);font-size:12px">
        Quên mật khẩu? Không có email khôi phục — quản trị viên reset bằng CLI trên server.
      </p>
    </div>
  </div>
</template>
