export function errorMessage(err: any, fallback = 'Có lỗi xảy ra, vui lòng thử lại.'): string {
  const msg =
    err?.data?.statusMessage ||
    err?.data?.message ||
    err?.statusMessage ||
    err?.message ||
    '';
  return msg || fallback;
}
