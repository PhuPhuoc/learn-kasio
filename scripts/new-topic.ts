/**
 * Scaffold a new topic content package (and optionally a custom Nuxt UI layer).
 * Usage: bun run content:new -- <slug> --title "Tên chủ đề" [--description "..."] [--section "Chương đầu"] [--lesson "Bài đầu"] [--ui]
 */
import fs from 'node:fs';
import path from 'node:path';

function foldVi(str: string) {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}
function slugify(str: string) {
  return foldVi(str).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'muc';
}
const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith('--'));
function flag(name: string, fallback: string) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
}
const hasUi = args.includes('--ui');
if (!slug) {
  console.error('Cách dùng: bun run content:new -- <slug> --title "Tên chủ đề" [--description "..."] [--section "Chương đầu"] [--lesson "Bài đầu"] [--ui]');
  process.exit(1);
}
if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
  console.error('Slug chỉ gồm chữ thường, số và gạch ngang.');
  process.exit(1);
}
const title = flag('title', 'Chủ đề mới');
const description = flag('description', '');
const sectionTitle = flag('section', 'Chương 01');
const lessonTitle = flag('lesson', 'Bài mở đầu');
const sectionSlug = slugify(sectionTitle) || 'chuong-01';
const lessonSlug = slugify(lessonTitle) || 'bai-mo-dau';
const root = process.cwd();
const topicDir = path.join(root, 'topics', slug);
if (fs.existsSync(topicDir)) {
  console.error(`Đã tồn tại topics/${slug}`);
  process.exit(1);
}
const sectionDir = path.join(topicDir, 'content', 'sections', sectionSlug);
const lessonDir = path.join(sectionDir, lessonSlug);
fs.mkdirSync(lessonDir, { recursive: true });
fs.writeFileSync(path.join(topicDir, 'topic.yaml'), `schema: 1
id: ${slug}
title: ${JSON.stringify(title)}
description: ${JSON.stringify(description)}
order: 99
sectionLabel: Chương
sectionLabelPlural: Chương
lessonLabel: Bài
theme: default
`);
fs.writeFileSync(path.join(sectionDir, 'section.yaml'), `schema: 1
id: ${sectionSlug}
title: ${JSON.stringify(sectionTitle)}
short: ${JSON.stringify(sectionTitle)}
description: ""
prereq: ""
order: 1
numLabel: "01"
`);
fs.writeFileSync(path.join(lessonDir, 'content.md'), `---
schema: 1
id: ${lessonSlug}
title: ${JSON.stringify(lessonTitle)}
order: 1
numLabel: "01"
durationMin: 20
type: ""
language: ""
prereq: ""
summary: ""
originalUrl: ""
---

## Mục tiêu

Mô tả mục tiêu của bài học.

## Nội dung

Viết nội dung bài học ở đây. Công thức viết trong \`$...$\` hoặc \`$$...$$\`.

\`\`\`python
print("hello")
\`\`\`
`);
if (hasUi) {
  const uiDir = path.join(topicDir, 'ui');
  fs.mkdirSync(path.join(uiDir, 'app', 'pages', 'topics', slug), { recursive: true });
  fs.writeFileSync(path.join(uiDir, 'nuxt.config.ts'), 'export default defineNuxtConfig({});\n');
  fs.writeFileSync(path.join(uiDir, 'app', 'pages', 'topics', slug, 'index.vue'), `<script setup lang="ts">
definePageMeta({ layout: 'default' });
const headers = import.meta.server ? useRequestHeaders(['cookie']) : undefined;
const { data } = await useAsyncData('${slug}-topic', () => $fetch<{ topic: any }>('/api/topics/${slug}', { headers }));
const topic = computed(() => data.value?.topic);
useHead(() => ({ title: \`\${topic.value?.title || '${title}'} — Kasio\` }));
</script>

<template>
  <div v-if="topic">
    <p class="eyebrow">UI riêng của chủ đề</p>
    <h1 style="font-size: 34px; margin: 8px 0 12px">{{ topic.title }}</h1>
    <p style="color: var(--muted); max-width: 68ch">{{ topic.description }}</p>
    <p class="chip" style="display:inline-flex; margin-top:14px">{{ topic.stats.lessons }} bài</p>
    <section style="display:grid; gap:18px; margin-top:24px">
      <article v-for="s in topic.sections" :key="s.id" class="p-feature">
        <h2 style="font-size:18px; margin-bottom:6px">{{ s.numLabel }} · {{ s.title }}</h2>
        <ul style="list-style:none; padding:0; margin:0; display:grid; gap:6px">
          <li v-for="l in s.lessons" :key="l.id">
            <NuxtLink :to="\`/topics/${slug}/sections/\${s.id}/lessons/\${l.id}\`" style="color: var(--fg-soft); text-decoration:none">
              {{ l.numLabel }} · {{ l.title }}
            </NuxtLink>
          </li>
        </ul>
      </article>
    </section>
  </div>
</template>
`);
  console.log(`Đã tạo UI layer starter tại topics/${slug}/ui/app/pages/topics/${slug}/index.vue — hãy phát triển giao diện riêng tại đây.`);
}
console.log(`Đã tạo chủ đề "${title}" tại topics/${slug}`);
console.log('Bước tiếp theo: sửa nội dung rồi chạy `bun run content:validate`.');
