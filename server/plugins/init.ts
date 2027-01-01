export default defineNitroPlugin(() => {
  try {
    useDb();
    ensureSearchIndex();
  } catch (err: any) {
    console.error('[init] Không khởi tạo được content/db:', err?.message || err);
  }
});
