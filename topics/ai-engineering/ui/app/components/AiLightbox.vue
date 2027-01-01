<script setup lang="ts">
const { lightbox, closeLightbox, openLightbox } = useAiModals();
function toggleZoom() {
  if (!lightbox.value) return;
  openLightbox({ ...lightbox.value, zoomed: !lightbox.value.zoomed });
}
</script>

<template>
  <div v-if="lightbox" class="modal lightbox">
    <div class="modal-backdrop" @click="closeLightbox" />
    <figure class="lightbox-figure" role="dialog" aria-modal="true" aria-label="Xem hình phóng to">
      <button class="icon-btn lightbox-close" type="button" aria-label="Đóng" @click="closeLightbox">
        <UiIcon name="x" :size="18" />
      </button>
      <div
        class="lightbox-stage"
        :class="{ 'is-diagram': Boolean(lightbox.html), 'is-zoomed': Boolean(lightbox.zoomed) }"
        @click="toggleZoom"
      >
        <img v-if="lightbox.src" :src="lightbox.src" :alt="lightbox.caption || ''" />
        <div v-else-if="lightbox.html" v-html="lightbox.html" />
      </div>
      <figcaption class="lightbox-caption">{{ lightbox.caption }}</figcaption>
    </figure>
  </div>
</template>
