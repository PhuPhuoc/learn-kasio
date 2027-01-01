<script setup lang="ts">
const { toasts, remove } = useToast();
</script>

<template>
  <div class="toast-region" aria-live="polite" aria-atomic="true">
    <button
      v-for="t in toasts"
      :key="t.id"
      type="button"
      class="toast"
      :class="`toast--${t.kind}`"
      @click="remove(t.id)"
    >
      <span class="toast-mark" aria-hidden="true">
        <UiIcon :name="t.kind === 'error' ? 'x' : 'check'" :size="13" />
      </span>
      <span>{{ t.message }}</span>
    </button>
  </div>
</template>
