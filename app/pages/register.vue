<script setup lang="ts">
definePageMeta({ layout: 'default' });
useHead({ title: 'Đăng ký — Kasio' });
const { user, register } = useAuth();
const route = useRoute();
const target = computed(() => {
  const r = route.query.redirect;
  return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : '/';
});
if (user.value) await navigateTo(target.value);

const username = ref('');
const displayName = ref('');
const password = ref('');
const confirm = ref('');
const error = ref('');
const loading = ref(false);

async function submit() {
  if (loading.value) return;
  error.value = '';
  if (!username.value.trim() || !password.value) {
    error.value = 'Nhập tên đăng nhập và mật khẩu.';
    return;
  }
  if (password.value.length < 8) {
    error.value = 'Mật khẩu cần ít nhất 8 ký tự.';
    return;
  }
  if (password.value !== confirm.value) {
    error.value = 'Mật khẩu nhập lại chưa khớp.';
    return;
  }
  loading.value = true;
  try {
    await register(username.value.trim(), password.value, displayName.value.trim() || undefined);
    await navigateTo(target.value);
  } catch (err: any) {
    error.value = errorMessage(err, 'Đăng ký không thành công.');
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="p-auth-wrap">
    <div class="p-auth-card">
      <p class="eyebrow">Kasio</p>
      <h1>Tạo tài khoản</h1>
      <p class="p-auth-sub">Ai cũng có thể tự đăng ký. Tài khoản dùng để giữ tiến độ học riêng trên server.</p>
      <form @submit.prevent="submit">
        <div v-if="error" class="p-error" role="alert">{{ error }}</div>
        <div class="p-field">
          <label for="reg-username">Tên đăng nhập</label>
          <input id="reg-username" v-model="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="32" />
          <span class="field-hint">3–32 ký tự: chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.</span>
        </div>
        <div class="p-field">
          <label for="reg-display">Tên hiển thị <span style="color:var(--faint)">(tuỳ chọn)</span></label>
          <input id="reg-display" v-model="displayName" type="text" autocomplete="name" maxlength="60" />
        </div>
        <div class="p-field">
          <label for="reg-password">Mật khẩu</label>
          <input id="reg-password" v-model="password" type="password" autocomplete="new-password" required minlength="8" />
          <span class="field-hint">Ít nhất 8 ký tự. Không có email khôi phục — hãy lưu kỹ mật khẩu.</span>
        </div>
        <div class="p-field">
          <label for="reg-confirm">Nhập lại mật khẩu</label>
          <input id="reg-confirm" v-model="confirm" type="password" autocomplete="new-password" required minlength="8" />
        </div>
        <button type="submit" class="portal-btn portal-btn--primary p-submit" :disabled="loading">
          <UiIcon name="sparkles" :size="15" />
          {{ loading ? 'Đang tạo tài khoản…' : 'Đăng ký' }}
        </button>
      </form>
      <p class="p-auth-foot">
        Đã có tài khoản? <NuxtLink :to="{ path: '/login', query: route.query }">Đăng nhập</NuxtLink>
      </p>
    </div>
  </div>
</template>
