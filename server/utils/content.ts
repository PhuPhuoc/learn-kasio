import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';

export function contentRoot() {
  return process.env.CONTENT_DIR
    ? path.resolve(process.env.CONTENT_DIR)
    : path.resolve(process.cwd(), 'topics');
}

export function contentBuildRoot() {
  return process.env.CONTENT_BUILD_DIR
    ? path.resolve(process.env.CONTENT_BUILD_DIR)
    : path.resolve(process.cwd(), '.content-build');
}

interface ContentCache {
  manifest: { generatedAt: string | null; topics: any[] };
  internal: { topics: any[] };
}

let cache: ContentCache | null = null;

function loadBuiltContent(): ContentCache {
  if (cache) return cache;
  const file = path.join(contentBuildRoot(), 'manifest.json');
  if (!fs.existsSync(file)) {
    throw new Error(`Chưa có nội dung pre-render (${file}). Chạy "bun run content:build" trước.`);
  }
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const root = contentRoot();
  const internalTopics = (raw.topics || []).map((topic: any) => {
    const topicDir = path.join(root, topic.id);
    const sections = (topic.sections || []).map((section: any) => {
      const sectionDir = path.join(topicDir, 'content', 'sections', section.id);
      return {
        ...section,
        _dir: sectionDir,
        lessons: (section.lessons || []).map((lesson: any) => ({
          ...lesson,
          _dir: path.join(sectionDir, lesson.id),
        })),
      };
    });
    return {
      ...topic,
      visibility: topic.visibility || 'public',
      allowedUsers: (topic.allowedUsers || []).map((u: string) => String(u).trim().toLowerCase()),
      _dir: topicDir,
      _sections: sections,
    };
  });
  const manifest = {
    generatedAt: raw.generatedAt || null,
    topics: internalTopics.map((topic: any) => {
      const { _dir, _sections, allowedUsers, ...clean } = topic;
      return clean;
    }),
  };
  cache = { manifest, internal: { topics: internalTopics } };
  return cache;
}

export function getInternalTopics() {
  return loadBuiltContent().internal.topics;
}

export function publicManifest() {
  return loadBuiltContent().manifest;
}

export function findTopic(topicId: string) {
  return getInternalTopics().find((t: any) => t.id === topicId) || null;
}

export function canAccessTopic(user: any, topic: any) {
  if (!topic) return false;
  if (topic.visibility !== 'private') return true;
  const username = String(user?.username || '').trim().toLowerCase();
  if (!username) return false;
  return (topic.allowedUsers || []).includes(username);
}

export function accessibleTopicIds(user: any) {
  const ids = new Set<string>();
  for (const topic of getInternalTopics()) {
    if (canAccessTopic(user, topic)) ids.add(topic.id);
  }
  return ids;
}

export function findAccessibleTopic(user: any, topicId: string) {
  const topic = findTopic(topicId);
  return canAccessTopic(user, topic) ? topic : null;
}

export function findSection(topic: any, sectionId: string) {
  return (topic?._sections || topic?.sections || []).find((s: any) => s.id === sectionId) || null;
}

export function findLesson(topic: any, section: any, lessonId: string) {
  return section?.lessons?.find((l: any) => l.id === lessonId) || null;
}

export function findLessonByUid(topicId: string, lessonUid: string) {
  const topic = findTopic(topicId);
  if (!topic) return null;
  for (const section of topic._sections || []) {
    for (const lesson of section.lessons || []) {
      if (lesson.uid === lessonUid) return { topic, section, lesson };
    }
  }
  return null;
}

export async function getLessonDetail(topicId: string, sectionId: string, lessonId: string) {
  const topic = findTopic(topicId);
  if (!topic) return null;
  const section = findSection(topic, sectionId);
  if (!section) return null;
  const lesson = findLesson(topic, section, lessonId);
  if (!lesson) return null;
  const file = path.join(contentBuildRoot(), 'lessons', topic.id, section.id, lesson.id) + '.json.gz';
  if (!fs.existsSync(file)) {
    throw new Error(`Thiếu bản pre-render cho bài ${topic.id}/${section.id}/${lesson.id}. Chạy "bun run content:build" trước.`);
  }
  return JSON.parse(gunzipSync(fs.readFileSync(file)).toString('utf8'));
}

export function readResourcePreview(topicId: string, sectionId: string, lessonId: string, rest: string[]) {
  const root = path.resolve(contentBuildRoot(), 'previews');
  const lessonRoot = path.resolve(root, topicId, sectionId, lessonId);
  const target = path.resolve(lessonRoot, ...rest);
  if (!target.startsWith(lessonRoot + path.sep)) return null;
  const file = target + '.json.gz';
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return null;
  try {
    return JSON.parse(gunzipSync(fs.readFileSync(file)).toString('utf8'));
  } catch {
    return null;
  }
}
