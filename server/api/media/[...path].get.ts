import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const ALLOWED = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif']);
const MIME: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif',
};

export default defineEventHandler(async (event) => {
  const user = requireUser(event);
  const raw = String(getRouterParam(event, 'path') || '');
  const segments = raw.split('/').filter(Boolean).map((s) => {
    try { return decodeURIComponent(s); } catch { return s; }
  });
  if (segments.length < 2) throw createError({ statusCode: 404 });
  const [topicId = '', ...rest] = segments;
  const topic = findAccessibleTopic(user, topicId);
  if (!topic) throw createError({ statusCode: 404 });
  const contentRoot = path.resolve(topic._dir, 'content');
  const abs = path.resolve(contentRoot, ...rest);
  if (!abs.startsWith(contentRoot + path.sep)) throw createError({ statusCode: 403 });
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw createError({ statusCode: 404 });
  const ext = path.extname(abs).toLowerCase();
  if (!ALLOWED.has(ext)) throw createError({ statusCode: 403, statusMessage: 'Định dạng media không hỗ trợ.' });

  setHeader(event, 'Cache-Control', 'private, max-age=86400');
  setHeader(event, 'X-Content-Type-Options', 'nosniff');
  setHeader(event, 'Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");

  if (ext === '.svg' || ext === '.gif') {
    setHeader(event, 'Content-Type', MIME[ext]);
    return fs.readFileSync(abs);
  }
  // Optimize raster assets on demand with a private WebP cache.
  try {
    const stat = fs.statSync(abs);
    const key = crypto.createHash('sha1').update(`${abs}:${stat.mtimeMs}:${stat.size}`).digest('hex');
    const cacheDir = process.env.MEDIA_CACHE_DIR || path.join(process.cwd(), '.cache', 'media');
    const out = path.join(cacheDir, `${key}.webp`);
    if (!fs.existsSync(out)) {
      fs.mkdirSync(cacheDir, { recursive: true });
      await sharp(abs).rotate().resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 82, effort: 4 }).toFile(out);
    }
    setHeader(event, 'Content-Type', 'image/webp');
    return fs.readFileSync(out);
  } catch {
    setHeader(event, 'Content-Type', MIME[ext]);
    return fs.readFileSync(abs);
  }
});
