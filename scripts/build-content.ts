// @ts-nocheck
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { loadManifest, getLessonDetail, renderResourcePreview } from './content-source';

const ROOT = process.cwd();
const SOURCE_ROOT = process.env.CONTENT_DIR
  ? path.resolve(process.env.CONTENT_DIR)
  : path.resolve(ROOT, 'topics');
const BUILD_DIR = process.env.CONTENT_BUILD_DIR
  ? path.resolve(process.env.CONTENT_BUILD_DIR)
  : path.resolve(ROOT, '.content-build');
const TMP_DIR = `${BUILD_DIR}.tmp-${process.pid}`;
const FORCE = process.argv.includes('--force');
const started = performance.now();

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data));
}

function writeJsonGz(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.json.gz', gzipSync(Buffer.from(JSON.stringify(data)), { level: 6 }));
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__pycache__' || entry.name === '.DS_Store') continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(abs, out);
    else if (entry.isFile()) out.push(abs);
  }
  return out;
}

function buildSignature() {
  const parts = [];
  for (const file of [
    path.join(ROOT, 'scripts', 'content-source.ts'),
    path.join(ROOT, 'scripts', 'build-content.ts'),
    path.join(ROOT, 'shared', 'content-schema.ts'),
  ]) {
    const st = fs.statSync(file);
    parts.push(`source:${path.basename(file)}:${st.size}:${st.mtimeMs}`);
  }
  for (const file of walkFiles(SOURCE_ROOT).sort()) {
    const st = fs.statSync(file);
    parts.push(`topic:${path.relative(SOURCE_ROOT, file)}:${st.size}:${st.mtimeMs}`);
  }
  return crypto.createHash('sha1').update(parts.join('\n')).digest('hex');
}

async function main() {
  const signature = buildSignature();
  const signatureFile = path.join(BUILD_DIR, 'signature');
  if (
    !FORCE &&
    fs.existsSync(path.join(BUILD_DIR, 'manifest.json')) &&
    fs.existsSync(signatureFile) &&
    fs.readFileSync(signatureFile, 'utf8') === signature
  ) {
    console.log('✓ Nội dung pre-render đã mới — bỏ qua (dùng --force để build lại).');
    return;
  }

  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(TMP_DIR, 'lessons'), { recursive: true });
  fs.mkdirSync(path.join(TMP_DIR, 'previews'), { recursive: true });

  const loaded = loadManifest();
  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    topics: loaded.internal.topics.map((topic) => ({
      id: topic.id,
      title: topic.title,
      description: topic.description,
      order: topic.order,
      sectionLabel: topic.sectionLabel,
      sectionLabelPlural: topic.sectionLabelPlural,
      lessonLabel: topic.lessonLabel,
      theme: topic.theme,
      visibility: topic.visibility,
      allowedUsers: topic.allowedUsers,
      regions: topic.regions,
      sections: topic.sections,
      stats: topic.stats,
    })),
  };
  writeJson(path.join(TMP_DIR, 'manifest.json'), manifest);

  let lessonCount = 0;
  let previewCount = 0;
  let sectionCount = 0;
  for (const topic of loaded.internal.topics) {
    for (const section of topic._sections) {
      sectionCount++;
      for (const lesson of section.lessons) {
        const detail = await getLessonDetail(topic.id, section.id, lesson.id);
        if (!detail) throw new Error(`Không render được ${topic.id}/${section.id}/${lesson.id}`);

        const previewRoot = path.join(TMP_DIR, 'previews', topic.id, section.id, lesson.id);
        for (const file of detail.resources?.files || []) {
          file.preview = false;
          const preview = await renderResourcePreview(path.join(lesson._dir, file.p), file.p);
          if (!preview) continue;
          writeJsonGz(path.join(previewRoot, ...file.p.split('/')), preview);
          file.preview = true;
          previewCount++;
        }

        writeJsonGz(path.join(TMP_DIR, 'lessons', topic.id, section.id, lesson.id), detail);
        lessonCount++;
      }
    }
  }

  fs.writeFileSync(path.join(TMP_DIR, 'signature'), signature);
  fs.rmSync(BUILD_DIR, { recursive: true, force: true });
  fs.renameSync(TMP_DIR, BUILD_DIR);

  const elapsed = Math.round(performance.now() - started);
  console.log(`✓ Pre-render ${lessonCount} bài · ${sectionCount} section · ${previewCount} code preview → ${path.relative(ROOT, BUILD_DIR) || BUILD_DIR} (${elapsed} ms)`);
}

main().catch((err) => {
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  console.error('[content:build]', err?.stack || err);
  process.exit(1);
});
