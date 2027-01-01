export interface ToastItem {
  id: number;
  message: string;
  kind: 'success' | 'error' | 'info';
}

let toastSeq = 0;

export function useToast() {
  const toasts = useState<ToastItem[]>('kasio:toasts', () => []);

  function remove(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  function show(message: string, kind: ToastItem['kind'] = 'success') {
    const id = ++toastSeq;
    toasts.value = [...toasts.value.slice(-3), { id, message, kind }];
    if (import.meta.client) {
      setTimeout(() => remove(id), 3200);
    }
    return id;
  }

  return { toasts, show, remove };
}
