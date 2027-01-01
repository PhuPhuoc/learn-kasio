import fs from 'node:fs';
import path from 'node:path';
import { createReadStream } from 'node:fs';

const MIME: Record<string, string> = {
  '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.py': 'text/plain; charset=utf-8', '.ts': 'text/plain; charset=utf-8',
  '.tsx': 'text/plain; charset=utf-8', '.js': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.yaml': 'text/plain; charset=utf-8',
  '.yml': 'text/plain; charset=utf-8', '.toml': 'text/plain; charset=utf-8',
  '.html': 'text/plain; charset=utf-8', '.css': 'text/plain; charset=utf-8',
  '.sql': 'text/plain; charset=utf-8', '.sh': 'text/plain; charset=utf-8',
  '.rs': 'text/plain; charset=utf-8', '.c': 'text/plain; charset=utf-8',
  '.h': 'text/plain; charset=utf-8', '.cpp': 'text/plain; charset=utf-8',
  '.csv': 'text/plain; charset=utf-8', '.jl': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf', '.ipynb': 'application/json; charset=utf-8',
};

function encodePath(p: string) {
  return p.split('/').map(encodeURIComponent).join('/');
}

function renderDirListing(title: string, baseUrl: string, entries: { name: string; dir: boolean }[]) {
  const rows = entries.map((e) => {
    const href = encodeURIComponent(e.name) + (e.dir ? '/' : '');
    return `<li><a href="${href}">${e.name}${e.dir ? '/' : ''}</a></li>`;
  }).join('\n');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#1F2637;color:#F2EFE9;font:15px/1.6 system-ui,sans-serif;padding:32px 20px}
main{max-width:820px;margin:0 auto}a{color:#8BC9FF;text-decoration:none}a:hover{text-decoration:underline}
.kicker{color:#FFC56E;font-size:12px;letter-spacing:.12em;text-transform:uppercase}
h1{font-size:21px;word-break:break-all;margin:6px 0 18px}ul{list-style:none;padding:0;margin:20px 0;border:1px solid #3C4862;border-radius:14px;overflow:hidden;background:#283146}
li+li{border-top:1px solid #3C4862}li a{display:block;padding:11px 16px}li a:hover{background:#34405A}
.back{display:inline-block;margin-bottom:14px;color:#AEB8CC}.empty{padding:12px 16px;color:#AEB8CC}
</style></head><body><main><a class="back" href="/">← Về trang chính</a><div class="kicker">Tài nguyên bài học</div><h1>${title}</h1><ul>${rows || '<li class="empty">Thư mục trống</li>'}</ul></main></body></html>`;
}

export default defineEventHandler((event) => {
  const user = requireUser(event);
  const raw = String(getRouterParam(event, 'path') || '');
  const segments = raw.split('/').filter(Boolean).map((s) => {
    try { return decodeURIComponent(s); } catch { return s; }
  });
  if (segments.length < 3) throw createError({ statusCode: 404 });
  const [topicId = '', sectionId = '', lessonId = '', ...rest] = segments;
  const topic = findAccessibleTopic(user, topicId);
  const section = findSection(topic, sectionId);
  const lesson = findLesson(topic, section, lessonId);
  if (!lesson) throw createError({ statusCode: 404, statusMessage: 'Không tìm thấy tài nguyên.' });
  if (!rest.length) throw createError({ statusCode: 404 });
  const lessonRoot = path.resolve(lesson._dir);
  const abs = path.resolve(lessonRoot, ...rest);
  if (abs !== lessonRoot && !abs.startsWith(lessonRoot + path.sep)) {
    throw createError({ statusCode: 403 });
  }
  if (!fs.existsSync(abs)) throw createError({ statusCode: 404, statusMessage: 'Không tìm thấy tệp.' });
  const stat = fs.statSync(abs);
  setHeader(event, 'Cache-Control', 'private, no-store');
  if (!stat.isDirectory() && getQuery(event).preview === '1') {
    const preview = readResourcePreview(topicId, sectionId, lessonId, rest);
    if (!preview) throw createError({ statusCode: 415, statusMessage: 'Tệp này không xem trước trực tiếp được.' });
    setHeader(event, 'Content-Type', 'application/json; charset=utf-8');
    setHeader(event, 'X-Content-Type-Options', 'nosniff');
    return preview;
  }
  if (stat.isDirectory()) {
    const entries = fs.readdirSync(abs, { withFileTypes: true })
      .filter((e) => e.name !== '__pycache__' && !e.name.startsWith('.'))
      .sort((a, b) => (a.isDirectory() === b.isDirectory() ? a.name.localeCompare(b.name) : a.isDirectory() ? -1 : 1))
      .map((e) => ({ name: e.name, dir: e.isDirectory() }));
    const title = `${topicId} / ${sectionId} / ${lessonId} / ${rest.join('/')}`;
    setHeader(event, 'Content-Type', 'text/html; charset=utf-8');
    return renderDirListing(title, event.path, entries);
  }
  const ext = path.extname(abs).toLowerCase();
  setHeader(event, 'Content-Type', MIME[ext] || 'application/octet-stream');
  setHeader(event, 'X-Content-Type-Options', 'nosniff');
  if (!['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext)) {
    setHeader(event, 'Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(path.basename(abs))}`);
  }
  return createReadStream(abs);
});
