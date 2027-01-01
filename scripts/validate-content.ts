import fs from 'node:fs';
import path from 'node:path';
import {
  topicSchema, sectionSchema, lessonFrontmatterSchema, extraFrontmatterSchema, quizSchema,
  parseFrontmatterFile, parseYaml,
} from '../shared/content-schema';

const ROOT = process.cwd();
const CONTENT_ROOT = process.env.CONTENT_DIR ? path.resolve(process.env.CONTENT_DIR) : path.resolve(ROOT, 'topics');
const errors: string[] = [];
const warnings: string[] = [];
const counts = { topics: 0, sections: 0, lessons: 0, quizzes: 0, extras: 0, images: 0 };

function err(msg: string) { errors.push(msg); }
function warn(msg: string) { warnings.push(msg); }

if (!fs.existsSync(CONTENT_ROOT)) {
  console.error('Không có thư mục topics:', CONTENT_ROOT);
  process.exit(1);
}

const topicDirs = fs.readdirSync(CONTENT_ROOT, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
const seenTopicIds = new Set<string>();
const seenLessonUids = new Set<string>();

for (const topicDirName of topicDirs) {
  const topicDir = path.join(CONTENT_ROOT, topicDirName);
  const topicFile = path.join(topicDir, 'topic.yaml');
  if (!fs.existsSync(topicFile)) {
    if (fs.existsSync(path.join(topicDir, 'content'))) err(`${topicDirName}: thiếu topic.yaml`);
    continue;
  }
  let topicData: any;
  try { topicData = parseYaml(fs.readFileSync(topicFile, 'utf8')); }
  catch (e: any) { err(`${topicDirName}/topic.yaml: YAML lỗi: ${e.message}`); continue; }
  const parsed = topicSchema.safeParse(topicData);
  if (!parsed.success) {
    err(`${topicDirName}/topic.yaml: ${parsed.error.issues.map((i) => `${i.path.join('.')} — ${i.message}`).join('; ')}`);
    continue;
  }
  const topic = parsed.data;
  if (topic.id !== topicDirName) err(`${topicDirName}: id "${topic.id}" khác tên thư mục`);
  if (seenTopicIds.has(topic.id)) err(`Trùng topic id: ${topic.id}`);
  seenTopicIds.add(topic.id);
  if (topic.visibility === 'private' && topic.allowedUsers.length === 0) {
    warn(`${topic.id}: visibility private nhưng allowedUsers rỗng — sẽ không ai xem được.`);
  }
  counts.topics++;
  const sectionsRoot = path.join(topicDir, 'content', 'sections');
  if (!fs.existsSync(sectionsRoot)) { warn(`${topic.id}: chưa có content/sections`); continue; }
  const sectionDirs = fs.readdirSync(sectionsRoot, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  const sectionIds = new Set<string>();
  // region references are validated after all sections are collected
  for (const sectionDirName of sectionDirs) {
    const sectionDir = path.join(sectionsRoot, sectionDirName);
    const secFile = path.join(sectionDir, 'section.yaml');
    if (!fs.existsSync(secFile)) { err(`${topic.id}/${sectionDirName}: thiếu section.yaml`); continue; }
    let secData: any;
    try { secData = parseYaml(fs.readFileSync(secFile, 'utf8')); }
    catch (e: any) { err(`${topic.id}/${sectionDirName}/section.yaml: YAML lỗi: ${e.message}`); continue; }
    const secParsed = sectionSchema.safeParse({ id: sectionDirName, ...secData });
    if (!secParsed.success) {
      err(`${topic.id}/${sectionDirName}/section.yaml: ${secParsed.error.issues.map((i) => `${i.path.join('.')} — ${i.message}`).join('; ')}`);
      continue;
    }
    const section = secParsed.data;
    if (section.id !== sectionDirName) err(`${topic.id}/${sectionDirName}: section id "${section.id}" khác tên thư mục`);
    if (sectionIds.has(section.id)) err(`${topic.id}: trùng section id ${section.id}`);
    sectionIds.add(section.id);
    counts.sections++;
    const lessonDirs = fs.readdirSync(sectionDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('_') && e.name !== 'assets' && e.name !== 'extra')
      .map((e) => e.name).sort();
    if (!lessonDirs.length) warn(`${topic.id}/${section.id}: chưa có bài nào`);
    for (const lessonDirName of lessonDirs) {
      const lessonDir = path.join(sectionDir, lessonDirName);
      const contentFile = path.join(lessonDir, 'content.md');
      if (!fs.existsSync(contentFile)) {
        // skip code/outputs directories at section level if any
        if (fs.existsSync(path.join(lessonDir, 'code')) || fs.existsSync(path.join(lessonDir, 'quiz.json'))) {
          err(`${topic.id}/${section.id}/${lessonDirName}: thiếu content.md`);
        }
        continue;
      }
      const raw = fs.readFileSync(contentFile, 'utf8');
      const fm = parseFrontmatterFile(raw);
      const lessonParsed = lessonFrontmatterSchema.safeParse({ id: lessonDirName, ...fm.data });
      if (!lessonParsed.success) {
        err(`${topic.id}/${section.id}/${lessonDirName}/content.md: ${lessonParsed.error.issues.map((i) => `${i.path.join('.')} — ${i.message}`).join('; ')}`);
        continue;
      }
      const lesson = lessonParsed.data;
      if (lesson.id !== lessonDirName) err(`${topic.id}/${section.id}/${lessonDirName}: id "${lesson.id}" khác tên thư mục`);
      const uid = `${section.id}/${lesson.id}`;
      if (seenLessonUids.has(`${topic.id}:${uid}`)) err(`${topic.id}: trùng lesson id ${uid}`);
      seenLessonUids.add(`${topic.id}:${uid}`);
      counts.lessons++;
      const quizFile = path.join(lessonDir, 'quiz.json');
      if (fs.existsSync(quizFile)) {
        try {
          const rawQuiz = JSON.parse(fs.readFileSync(quizFile, 'utf8'));
          const qp = quizSchema.safeParse(Array.isArray(rawQuiz) ? { questions: rawQuiz } : rawQuiz);
          if (!qp.success) err(`${topic.id}/${uid}/quiz.json: ${qp.error.issues.map((i) => i.message).join('; ')}`);
          else counts.quizzes++;
        } catch (e: any) { err(`${topic.id}/${uid}/quiz.json: JSON lỗi: ${e.message}`); }
      }
      const extraDir = path.join(lessonDir, 'extra');
      if (fs.existsSync(extraDir)) {
        for (const file of fs.readdirSync(extraDir).filter((f) => f.endsWith('.md'))) {
          const xp = parseFrontmatterFile(fs.readFileSync(path.join(extraDir, file), 'utf8'));
          const ep = extraFrontmatterSchema.safeParse({ id: file.replace(/\.md$/, ''), ...xp.data });
          if (!ep.success) err(`${topic.id}/${uid}/extra/${file}: ${ep.error.issues.map((i) => i.message).join('; ')}`);
          else counts.extras++;
        }
      }
      // images and relative links
      for (const m of fm.body.matchAll(/!\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)) {
        const src = m[1];
        if (/^(https?:|data:|\/)/i.test(src)) continue;
        counts.images++;
        const clean = src.split('#')[0].split('?')[0].replace(/^\.\//, '');
        const candidates = [
          path.join(lessonDir, clean),
          path.join(sectionDir, clean),
          path.join(topicDir, 'content', clean),
        ];
        if (!candidates.some((c) => fs.existsSync(c))) err(`${topic.id}/${uid}: ảnh không tồn tại "${src}"`);
      }
      for (const m of fm.body.matchAll(/\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)) {
        const href = m[1];
        if (/^(https?:|mailto:|tel:|data:|#|\/)/i.test(href)) continue;
        if (href.endsWith('.md')) {
          const target = path.resolve(lessonDir, href.split('#')[0]);
          if (!fs.existsSync(target) && !fs.existsSync(path.resolve(sectionDir, href.split('#')[0]))) {
            warn(`${topic.id}/${uid}: link .md chưa resolve được: ${href}`);
          }
        }
      }
    }
  }
  for (const r of topic.regions || []) {
    for (const sid of r.sections) if (!sectionIds.has(sid)) err(`${topic.id}: region "${r.id}" tham chiếu section không tồn tại "${sid}"`);
  }
}

console.log(JSON.stringify({ ok: errors.length === 0, counts, warnings: warnings.length, errors: errors.length }, null, 2));
if (warnings.length) {
  console.log('Cảnh báo:');
  for (const w of warnings.slice(0, 20)) console.log('  -', w);
}
if (errors.length) {
  console.error('Lỗi:');
  for (const e of errors.slice(0, 60)) console.error('  -', e);
  process.exit(1);
}
console.log(`✓ Content hợp lệ: ${counts.topics} topic · ${counts.sections} section · ${counts.lessons} bài · ${counts.quizzes} quiz · ${counts.extras} extra · ${counts.images} ảnh`);
