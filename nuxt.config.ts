import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const topicsDir = path.join(rootDir, 'topics');
const topicLayers = existsSync(topicsDir)
  ? readdirSync(topicsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && existsSync(path.join(topicsDir, e.name, 'ui', 'nuxt.config.ts')))
      .sort()
      .map((e) => path.join(topicsDir, e.name, 'ui'))
  : [];

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  ssr: true,
  extends: topicLayers,
  css: ['~/assets/css/global.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'vi' },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#1F2637' },
        { name: 'robots', content: 'noindex, nofollow' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'stylesheet', href: '/katex/katex.min.css' },
      ],
      script: [
        {
          tagPosition: 'head',
          innerHTML: "document.documentElement.classList.add('js');try{if(localStorage.getItem('kasio-rail-collapsed')==='1')document.documentElement.classList.add('rail-collapsed')}catch(e){}",
        },
      ],
    },
  },
  nitro: {
    externals: {
      external: ['better-sqlite3', '@node-rs/argon2', 'sharp'],
    },
  },
});
