export function formatPercent(pct: number): string {
  if (!Number.isFinite(pct) || pct <= 0) return '0%';
  if (pct >= 100) return '100%';
  if (pct < 1) return `${pct.toFixed(1)}%`;
  return `${Math.round(pct)}%`;
}

export function formatMinutes(min: number | null | undefined): string {
  if (min == null) return '';
  if (min >= 180 && min % 60 === 0) return `${min / 60} giờ`;
  if (min >= 120) return `${Math.round((min / 60) * 10) / 10} giờ`;
  return `${min} phút`;
}

export function formatHours(min: number | null | undefined): string {
  if (min == null) return '';
  const h = min / 60;
  if (h >= 10) return `${Math.round(h)} giờ`;
  return `${Math.round(h * 10) / 10} giờ`;
}

export function humanSize(bytes: number | null | undefined): string {
  if (bytes == null) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function encodePath(p: string): string {
  return String(p).split('/').map(encodeURIComponent).join('/');
}

export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
