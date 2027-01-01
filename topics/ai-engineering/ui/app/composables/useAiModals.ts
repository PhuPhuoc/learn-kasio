export type AiModalName = 'map';

export interface LightboxPayload {
  src?: string;
  html?: string;
  caption?: string;
  zoomed?: boolean;
}

export function useAiModals() {
  const active = useState<AiModalName | null>('ai:modal', () => null);
  const lightbox = useState<LightboxPayload | null>('ai:lightbox', () => null);

  function openModal(name: AiModalName) {
    active.value = name;
  }
  function closeModal() {
    active.value = null;
  }
  function openMap() {
    active.value = 'map';
  }
  function openLightbox(payload: LightboxPayload) {
    lightbox.value = payload;
  }
  function closeLightbox() {
    lightbox.value = null;
  }
  return { active, lightbox, openModal, closeModal, openMap, openLightbox, closeLightbox };
}
