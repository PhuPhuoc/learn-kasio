// @ts-nocheck
import fs from 'node:fs';
import path from 'node:path';
import MarkdownIt from 'markdown-it';
import katex from 'katex';
import { createHighlighter } from 'shiki';
import {
  parseFrontmatterFile, parseYaml, topicSchema, sectionSchema, lessonFrontmatterSchema,
  extraFrontmatterSchema, quizSchema,
} from '../shared/content-schema';

export const KASIO_THEME = {
  name: 'kasio-dem',
  type: 'dark',
  colors: { 'editor.background': '#1A2131', 'editor.foreground': '#E9E6DF' },
  tokenColors: [
    { settings: { foreground: '#E9E6DF' } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: '#7F8CA6', fontStyle: 'italic' } },
    { scope: ['keyword', 'storage.type', 'storage.modifier', 'keyword.control', 'keyword.operator.new'], settings: { foreground: '#FFC56E' } },
    { scope: ['string', 'string.quoted', 'string.template', 'string.other'], settings: { foreground: '#9FE3C4' } },
    { scope: ['constant.numeric', 'constant.language', 'constant.character', 'constant.other'], settings: { foreground: '#C5A8FF' } },
    { scope: ['entity.name.function', 'support.function', 'meta.function-call'], settings: { foreground: '#8BC9FF' } },
    { scope: ['entity.name.type', 'support.type', 'support.class', 'entity.name.class'], settings: { foreground: '#74E3C1' } },
    { scope: ['variable', 'variable.other', 'variable.parameter'], settings: { foreground: '#DCE2EE' } },
    { scope: ['keyword.operator', 'punctuation'], settings: { foreground: '#A9B5CC' } },
    { scope: ['entity.name.tag', 'markup.heading', 'markup.bold'], settings: { foreground: '#FFA08F' } },
    { scope: ['string.regexp', 'constant.other.placeholder', 'variable.other.placeholder'], settings: { foreground: '#FFA08F' } },
    { scope: ['markup.inline.raw', 'markup.fenced_code'], settings: { foreground: '#FFD89B' } },
    { scope: ['invalid'], settings: { foreground: '#FF7B72' } },
  ],
};

const LANG_LABELS = {
  python: 'Python', bash: 'Bash', shell: 'Shell', shellscript: 'Shell', shellsession: 'Shell',
  console: 'Shell', json: 'JSON', jsonc: 'JSONC', markdown: 'Markdown', text: 'Văn bản',
  yaml: 'YAML', typescript: 'TypeScript', javascript: 'JavaScript', c: 'C', cpp: 'C++',
  rust: 'Rust', java: 'Java', html: 'HTML', css: 'CSS', xml: 'XML', http: 'HTTP',
  dockerfile: 'Dockerfile', toml: 'TOML', julia: 'Julia', asm: 'Assembly', plaintext: 'Văn bản',
  vue: 'Vue', tsx: 'TSX', jsx: 'JSX', sql: 'SQL',
};

export function contentRoot() {
  return process.env.CONTENT_DIR
    ? path.resolve(process.env.CONTENT_DIR)
    : path.resolve(process.cwd(), 'topics');
}

export function foldVi(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function slugify(str = '') {
  return foldVi(str)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'muc';
}

const stripGloss = (str = '') =>
  String(str).replace(/\*\(chú thích:\s*([\s\S]*?)\)\*/g, '').replace(/\s+/g, ' ').trim();

function walk(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__pycache__' || entry.name === '.DS_Store' || entry.name === 'node_modules') continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(abs, base, out);
    else if (entry.isFile()) out.push({ abs, rel: path.relative(base, abs).split(path.sep).join('/') });
  }
  return out;
}

function parseQuiz(absQuiz) {
  if (!fs.existsSync(absQuiz)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(absQuiz, 'utf8'));
    const parsed = quizSchema.safeParse(Array.isArray(raw) ? { questions: raw } : raw);
    if (!parsed.success) return [];
    return parsed.data.questions.map((q) => ({
      question: q.question,
      options: q.options,
      correct: q.correct,
      explanation: q.explanation || '',
      stage: q.stage || '',
    }));
  } catch {
    return [];
  }
}

function lessonDirsIn(sectionDir) {
  if (!fs.existsSync(sectionDir)) return [];
  return fs.readdirSync(sectionDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_') && e.name !== 'extra' && e.name !== 'assets')
    .map((e) => e.name)
    .filter((name) => fs.existsSync(path.join(sectionDir, name, 'content.md')));
}

function readLessonMeta(topic, section, lessonDirName) {
  const lessonDir = path.join(section._dir, lessonDirName);
  const fileName = fs.existsSync(path.join(lessonDir, 'content.md')) ? 'content.md' : null;
  if (!fileName) return null;
  const raw = fs.readFileSync(path.join(lessonDir, fileName), 'utf8');
  const { data } = parseFrontmatterFile(raw);
  const parsed = lessonFrontmatterSchema.safeParse({ id: lessonDirName, ...data });
  if (!parsed.success) {
    console.warn(`[content] ${topic.id}/${section.id}/${lessonDirName}: frontmatter không hợp lệ`, parsed.error.issues[0]?.message);
    return null;
  }
  const fm = parsed.data;
  const quiz = parseQuiz(path.join(lessonDir, 'quiz.json'));
  const lessonFiles = walk(lessonDir).filter((f) => !f.rel.startsWith('assets/') && !f.rel.startsWith('extra/') && f.rel !== 'content.md' && f.rel !== 'quiz.json');
  const hasCode = lessonFiles.some((f) => f.rel.startsWith('code/'));
  const hasOutputs = lessonFiles.some((f) => f.rel.startsWith('outputs/'));
  return {
    id: fm.id,
    uid: `${section.id}/${fm.id}`,
    legacyId: fm.legacyId || '',
    title: fm.title,
    order: fm.order,
    numLabel: fm.numLabel || String(fm.order).padStart(2, '0'),
    durationMin: fm.durationMin,
    type: fm.type || '',
    language: fm.language || '',
    prereq: fm.prereq || '',
    summary: fm.summary || '',
    originalUrl: fm.originalUrl || '',
    quizCount: quiz.length,
    hasCode,
    hasOutputs,
    _dir: lessonDir,
    _quiz: quiz,
  };
}

let manifestCache = null;
let lessonPathIndex = null;

export function loadManifest(force = false) {
  if (manifestCache && !force) return manifestCache;
  const root = contentRoot();
  const topics = [];
  if (!fs.existsSync(root)) {
    manifestCache = { topics: [], generatedAt: new Date().toISOString() };
    return manifestCache;
  }
  const topicDirs = fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  for (const topicDirName of topicDirs) {
    const topicDir = path.join(root, topicDirName);
    const topicFile = path.join(topicDir, 'topic.yaml');
    if (!fs.existsSync(topicFile)) continue;
    let topicParsed;
    try {
      topicParsed = topicSchema.safeParse(parseYaml(fs.readFileSync(topicFile, 'utf8')));
    } catch (err) {
      console.warn(`[content] Không đọc được ${topicFile}:`, err.message);
      continue;
    }
    if (!topicParsed.success) {
      console.warn(`[content] topic.yaml không hợp lệ (${topicDirName}):`, topicParsed.error.issues[0]?.message);
      continue;
    }
    const topicConf = topicParsed.data;
    if (topicConf.id !== topicDirName) {
      console.warn(`[content] topic id "${topicConf.id}" khác thư mục "${topicDirName}"`);
    }
    const sectionsRoot = path.join(topicDir, 'content', 'sections');
    const sections = [];
    if (fs.existsSync(sectionsRoot)) {
      const sectionDirs = fs.readdirSync(sectionsRoot, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
      for (const sectionDirName of sectionDirs) {
        const sectionDir = path.join(sectionsRoot, sectionDirName);
        const secFile = path.join(sectionDir, 'section.yaml');
        if (!fs.existsSync(secFile)) continue;
        let secParsed;
        try {
          secParsed = sectionSchema.safeParse({ id: sectionDirName, ...(parseYaml(fs.readFileSync(secFile, 'utf8')) || {}) });
        } catch (err) {
          console.warn(`[content] Không đọc được ${secFile}:`, err.message);
          continue;
        }
        if (!secParsed.success) {
          console.warn(`[content] section.yaml không hợp lệ (${topicDirName}/${sectionDirName}):`, secParsed.error.issues[0]?.message);
          continue;
        }
        const secConf = secParsed.data;
        const region = topicConf.regions?.find((r) => r.sections.includes(secConf.id));
        const section = {
          id: secConf.id,
          legacyId: secConf.legacyId || '',
          title: secConf.title,
          short: secConf.short || secConf.title,
          description: secConf.description || '',
          prereq: secConf.prereq || '',
          startCommand: secConf.startCommand || '',
          order: secConf.order,
          numLabel: secConf.numLabel || String(secConf.order).padStart(2, '0'),
          region: region?.id || null,
          color: region?.color || 'c1',
          lessons: [],
          _dir: sectionDir,
        };
        for (const lessonDirName of lessonDirsIn(sectionDir).sort()) {
          const meta = readLessonMeta({ id: topicConf.id }, section, lessonDirName);
          if (meta) section.lessons.push(meta);
        }
        section.lessons.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
        section.lessonCount = section.lessons.length;
        section.minutes = section.lessons.reduce((sum, l) => sum + (l.durationMin || 0), 0);
        section.hours = Math.round((section.minutes / 60) * 10) / 10;
        sections.push(section);
      }
    }
    sections.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
    const lessons = sections.flatMap((s) => s.lessons);
    const topic = {
      id: topicConf.id,
      title: topicConf.title,
      description: topicConf.description,
      order: topicConf.order,
      sectionLabel: topicConf.sectionLabel,
      sectionLabelPlural: topicConf.sectionLabelPlural,
      lessonLabel: topicConf.lessonLabel,
      theme: topicConf.theme,
      visibility: topicConf.visibility || 'public',
      allowedUsers: (topicConf.allowedUsers || []).map((u) => u.toLowerCase()),
      regions: (topicConf.regions || []).map((r) => ({
        id: r.id, name: r.name, color: r.color, range: r.range, blurb: r.blurb, sections: r.sections,
      })),
      sections: sections.map((s) => ({
        id: s.id, legacyId: s.legacyId, title: s.title, short: s.short,
        description: s.description, prereq: s.prereq, startCommand: s.startCommand,
        order: s.order, numLabel: s.numLabel, region: s.region, color: s.color,
        lessonCount: s.lessonCount, minutes: s.minutes, hours: s.hours,
        lessons: s.lessons.map((l) => ({
          id: l.id, uid: l.uid, legacyId: l.legacyId, title: l.title, order: l.order,
          numLabel: l.numLabel, durationMin: l.durationMin, type: l.type, language: l.language,
          prereq: l.prereq, summary: l.summary, originalUrl: l.originalUrl,
          quizCount: l.quizCount, hasCode: l.hasCode, hasOutputs: l.hasOutputs,
        })),
      })),
      stats: {
        sections: sections.length,
        lessons: lessons.length,
        totalMinutes: lessons.reduce((sum, l) => sum + (l.durationMin || 0), 0),
        quizzes: lessons.filter((l) => l.quizCount > 0).length,
        quizQuestions: lessons.reduce((sum, l) => sum + l.quizCount, 0),
      },
      _dir: topicDir,
      _sections: sections,
    };
    topic.stats.totalHours = Math.round(topic.stats.totalMinutes / 60);
    topics.push(topic);
  }
  topics.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const pathIndex = new Map();
  for (const t of topics) {
    for (const s of t._sections) for (const l of s.lessons) pathIndex.set(l._dir, { topicId: t.id, sectionId: s.id, lessonId: l.id });
  }
  lessonPathIndex = pathIndex;
  const manifest = {
    generatedAt: new Date().toISOString(),
    topics: topics.map((t) => {
      const { _dir, _sections, allowedUsers: _allowedUsers, ...clean } = t;
      return {
        ...clean,
        sections: clean.sections.map((s) => ({
          ...s,
          lessons: s.lessons.map((l) => ({
            id: l.id, uid: l.uid, title: l.title, order: l.order, numLabel: l.numLabel,
            durationMin: l.durationMin, type: l.type, quizCount: l.quizCount,
            hasCode: l.hasCode, hasOutputs: l.hasOutputs,
          })),
        })),
      };
    }),
  };
  manifestCache = { manifest, internal: { topics } };
  return manifestCache;
}

function getInternalTopics() {
  loadManifest();
  return manifestCache.internal.topics;
}

function findTopic(topicId) {
  return getInternalTopics().find((t) => t.id === topicId) || null;
}

function findSection(topic, sectionId) {
  return topic?._sections.find((s) => s.id === sectionId) || null;
}

export function findLesson(topic, section, lessonId) {
  return section?.lessons.find((l) => l.id === lessonId) || null;
}

// ---------- markdown renderer (ported from Astro build pipeline) ----------
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s = '') => esc(s).replace(/"/g, '&quot;');
const encodePath = (p = '') => p.split('/').map(encodeURIComponent).join('/');

let highlighter = null;
const loadedLangs = new Set();
const MD_STATE = { md: null };
const LANGS = ['python', 'bash', 'shell', 'shellscript', 'shellsession', 'json', 'jsonc', 'markdown', 'text', 'yaml', 'typescript', 'javascript', 'c', 'cpp', 'rust', 'java', 'html', 'css', 'xml', 'http', 'dockerfile', 'toml', 'julia', 'asm', 'console', 'plaintext', 'sql', 'vue', 'tsx', 'jsx'];

async function ensureHighlighter() {
  if (highlighter) return;
  highlighter = await createHighlighter({ themes: [KASIO_THEME], langs: LANGS });
  for (const l of highlighter.getLoadedLanguages()) loadedLangs.add(l);
  loadedLangs.add('text');
  loadedLangs.add('plaintext');
}

function createMd() {
  const md = new MarkdownIt({ html: true, linkify: true, typographer: false, breaks: false });
  const VI_DIACRITIC = /[àáảãạăắằẳẵặâấầẩẫậđêếềểễệôốồổỗộơớờởỡợưứừửữựÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬĐÊẾỀỂỄỆÔỐỒỔỖỘƠỚỜỞỠỢƯỨỪỬỮỰ]/;
  const looksLikeProseOrCurrency = (content) => {
    const stripped = content
      .replace(/\\(?:text|textrm|mathrm|operatorname|mathbf|mathit|mathsf|mathtt)\{[^{}]*\}/g, '')
      .replace(/\\[a-zA-Z]+/g, '')
      .replace(/\\[,;! ]/g, '');
    if (VI_DIACRITIC.test(stripped)) return true;
    if (/^\s*\d/.test(content) && /\s+[A-Za-z]{2,}/.test(stripped)) return true;
    return false;
  };
  const mathInlineRule = (state, silent) => {
    const start = state.pos;
    const src = state.src;
    if (src[start] !== '$') return false;
    const isDouble = src[start + 1] === '$';
    let pos = start + (isDouble ? 2 : 1);
    const max = state.posMax;
    while (pos < max) {
      if (src[pos] === '\\' && !isDouble) { pos += 2; continue; }
      if (isDouble && src[pos] === '$' && src[pos + 1] === '$') {
        const content = src.slice(start + 2, pos);
        if (!content.trim()) return false;
        if (!silent) {
          const token = state.push('math_inline_double', 'math', 0);
          token.content = content.trim();
          token.markup = '$$';
        }
        state.pos = pos + 2;
        return true;
      }
      if (!isDouble && src[pos] === '$') {
        const content = src.slice(start + 1, pos);
        if (!content.trim()) return false;
        if (looksLikeProseOrCurrency(content)) return false;
        if (silent) return false;
        const token = state.push('math_inline', 'math', 0);
        token.content = content.trim();
        token.markup = '$';
        state.pos = pos + 1;
        return true;
      }
      if (src[pos] === '\n' && !isDouble) { pos++; continue; }
      pos++;
    }
    return false;
  };
  const mathBlockRule = (state, startLine, endLine, silent) => {
    const pos = state.bMarks[startLine] + state.tShift[startLine];
    const max = state.eMarks[startLine];
    if (state.src.slice(pos, pos + 2) !== '$$') return false;
    const firstRest = state.src.slice(pos + 2, max);
    const singleClose = firstRest.indexOf('$$');
    if (singleClose >= 0) {
      const before = firstRest.slice(0, singleClose);
      const after = firstRest.slice(singleClose + 2).trim();
      if (!after && before.trim()) {
        if (!silent) {
          const token = state.push('math_block', 'math', 0);
          token.block = true;
          token.content = before.trim();
          token.markup = '$$';
          token.map = [startLine, startLine + 1];
        }
        state.line = startLine + 1;
        return true;
      }
    }
    const contentLines = [];
    if (firstRest.trim()) contentLines.push(firstRest);
    let nextLine = startLine + 1;
    let found = false;
    for (let l = startLine + 1; l < endLine; l++) {
      const lStart = state.bMarks[l] + state.tShift[l];
      const lEnd = state.eMarks[l];
      const text = state.src.slice(lStart, lEnd);
      const close = text.indexOf('$$');
      if (close >= 0) {
        const before = text.slice(0, close);
        if (before.trim()) contentLines.push(before);
        nextLine = l + 1;
        found = true;
        break;
      }
      contentLines.push(text);
    }
    if (!found) return false;
    const content = contentLines.join('\n').trim();
    if (!content) return false;
    if (!silent) {
      const token = state.push('math_block', 'math', 0);
      token.block = true;
      token.content = content;
      token.markup = '$$';
      token.map = [startLine, nextLine];
    }
    state.line = nextLine;
    return true;
  };
  md.inline.ruler.before('escape', 'math_inline', mathInlineRule);
  md.block.ruler.before('fence', 'math_block', mathBlockRule);

  const renderKatex = (tex, displayMode, env, where) => {
    try {
      return katex.renderToString(tex, { displayMode, throwOnError: true, strict: false, trust: true });
    } catch (err) {
      env.warnings.push(`[math] ${where}: ${err.message.slice(0, 160)}`);
      return null;
    }
  };
  md.renderer.rules.math_inline = (tokens, idx, options, env) => {
    const tex = tokens[idx].content;
    if (!tex || !tex.trim()) return esc(tokens[idx].markup || '$') + esc(tex) + esc(tokens[idx].markup || '$');
    const html = renderKatex(tex, false, env, 'inline');
    return html ? `<span class="math-inline">${html}</span>` : `<code class="math-broken">${esc(tex)}</code>`;
  };
  md.renderer.rules.math_inline_double = (tokens, idx, options, env) => {
    const tex = tokens[idx].content;
    const html = renderKatex(tex.trim(), true, env, 'inline-display');
    return html ? `<span class="math-block math-display-inline">${html}</span>` : `<code class="math-broken">${esc(tex)}</code>`;
  };
  md.renderer.rules.math_block = (tokens, idx, options, env) => {
    const tex = tokens[idx].content;
    const html = renderKatex(tex.trim(), true, env, 'block');
    return html ? `<div class="math-block">${html}</div>` : `<pre class="math-broken">${esc(tex)}</pre>`;
  };
  md.renderer.rules.fence = (tokens, idx, options, env) => {
    const token = tokens[idx];
    const info = (token.info || '').trim();
    const langRaw = (info.split(/\s+/)[0] || '').toLowerCase();
    const code = token.content.replace(/\n$/, '');
    if (langRaw === 'mermaid') {
      return `<figure class="diagram" data-diagram><div class="diagram-canvas"></div><pre class="diagram-src">${esc(code)}</pre><figcaption class="diagram-bar"><span class="diagram-kind">Sơ đồ</span><span class="diagram-actions"><button type="button" class="mini-btn" data-diagram-copy>Sao chép mã</button><button type="button" class="mini-btn" data-diagram-zoom>Phóng to</button></span></figcaption></figure>`;
    }
    if (langRaw === 'math') {
      const html = renderKatex(code.trim(), true, env, 'math-fence');
      return html ? `<div class="math-block">${html}</div>` : `<pre class="math-broken">${esc(code)}</pre>`;
    }
    const lang = langRaw || 'text';
    let highlighted;
    try {
      highlighted = highlighter.codeToHtml(code, { lang: loadedLangs.has(lang) ? lang : 'text', theme: 'kasio-dem' });
    } catch (err) {
      highlighted = `<pre><code>${esc(code)}</code></pre>`;
    }
    const label = LANG_LABELS[lang] || (langRaw ? langRaw.toUpperCase() : 'VĂN BẢN');
    return `<figure class="codeblock" data-lang="${escAttr(lang)}"><figcaption class="code-head"><span class="code-lang">${esc(label)}</span><button type="button" class="copy-btn" data-copy-code aria-label="Sao chép đoạn mã"><span class="copy-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></span><span class="copy-label">Sao chép</span></button></figcaption><div class="code-body">${highlighted}</div></figure>`;
  };
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const href = token.attrGet('href') || '';
    if (/^https?:/i.test(href)) {
      token.attrSet('target', '_blank');
      token.attrSet('rel', 'noopener noreferrer');
      token.attrJoin('class', 'ext-link');
    } else if (env.resolveHref) {
      const resolved = env.resolveHref(href);
      if (resolved) token.attrSet('href', resolved);
    }
    return self.renderToken(tokens, idx, options);
  };
  const resolveImageUrl = (rawSrc, env) => {
    const src = String(rawSrc || '').trim();
    if (!src) return '';
    if (/^(https?:|data:)/i.test(src) || src.startsWith('/')) return src;
    const clean = src.split('#')[0].split('?')[0].replace(/^\.\//, '');
    const candidates = [];
    if (env.lessonDir) {
      candidates.push({ rel: `sections/${env.sectionId}/${env.lessonId}/${clean}`, abs: path.join(env.lessonDir, clean) });
    }
    if (env.sectionDir) candidates.push({ rel: `sections/${env.sectionId}/${clean}`, abs: path.join(env.sectionDir, clean) });
    if (env.topicDir) candidates.push({ rel: clean, abs: path.join(env.topicDir, 'content', clean) });
    for (const c of candidates) {
      if (fs.existsSync(c.abs) && fs.statSync(c.abs).isFile()) {
        return `/api/media/${encodeURIComponent(env.topicId)}/${encodePath(c.rel)}`;
      }
    }
    env.warnings.push(`[image] ${env.sectionId}/${env.lessonId}: không tìm thấy ${src}`);
    return src;
  };
  const imageAttrs = (token, env) => {
    const rawSrc = token.attrGet('src') || '';
    const alt = token.content || token.attrGet('alt') || '';
    const title = token.attrGet('title') || '';
    const url = resolveImageUrl(rawSrc, env);
    let attrs = `src="${escAttr(url)}" alt="${escAttr(alt)}" loading="lazy" decoding="async"`;
    if (title) attrs += ` title="${escAttr(title)}"`;
    return { attrs, alt, title, url };
  };
  md.renderer.rules.image = (tokens, idx, options, env) => {
    const { attrs } = imageAttrs(tokens[idx], env);
    return `<img ${attrs} class="zoomable">`;
  };
  md.core.ruler.push('kasio_headings', (state) => {
    const env = state.env;
    const used = new Map();
    for (let i = 0; i < state.tokens.length; i++) {
      const t = state.tokens[i];
      if (t.type !== 'heading_open') continue;
      const inline = state.tokens[i + 1];
      const text = inline && inline.type === 'inline' ? inline.children.filter((c) => ['text', 'code_inline'].includes(c.type)).map((c) => c.content).join('') : '';
      const base = slugify(text || 'muc');
      const n = used.get(base) || 0;
      used.set(base, n + 1);
      const id = n ? `${base}-${n + 1}` : base;
      t.attrSet('id', id);
      if (['h2', 'h3', 'h4'].includes(t.tag)) {
        env.toc.push({ level: +t.tag[1], text: text.replace(/\s+/g, ' ').trim().slice(0, 120), id });
      }
    }
  });
  md.renderer.rules.heading_close = (tokens, idx, options, env, self) => {
    const open = tokens[idx - 2];
    const id = open && open.attrGet ? open.attrGet('id') : null;
    const anchor = id ? `<a class="hanchor" href="#${escAttr(id)}" aria-label="Liên kết tới mục này" title="Liên kết tới mục này">#</a>` : '';
    return anchor + self.renderToken(tokens, idx, options);
  };
  md.core.ruler.push('kasio_figures', (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== 'paragraph_open') continue;
      const inline = tokens[i + 1];
      const close = tokens[i + 2];
      if (!inline || inline.type !== 'inline' || !close || close.type !== 'paragraph_close') continue;
      const kids = (inline.children || []).filter((c) => !(c.type === 'text' && !c.content.trim()));
      if (kids.length !== 1 || kids[0].type !== 'image') continue;
      const { attrs, alt, title } = imageAttrs(kids[0], state.env);
      const caption = title || alt;
      const html = `<figure class="md-figure"><button type="button" class="figure-btn" data-lightbox data-caption="${escAttr(caption)}" aria-label="Phóng to hình: ${escAttr(caption)}"><img ${attrs}></button>${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
      const tok = new state.Token('html_block', '', 0);
      tok.content = html;
      tokens.splice(i, 3, tok);
    }
  });
  md.renderer.rules.table_open = (tokens, idx, options, env, self) => `<div class="table-wrap">${self.renderToken(tokens, idx, options)}`;
  md.renderer.rules.table_close = (tokens, idx, options, env, self) => `${self.renderToken(tokens, idx, options)}</div>`;
  return md;
}

function replaceGlossInText(text, env) {
  return text.replace(/\*\(chú thích:\s*([\s\S]*?)\)\*/g, (m, note) => {
    const clean = note.replace(/\s+/g, ' ').trim();
    env.glossCount = (env.glossCount || 0) + 1;
    return `<span class="gloss" tabindex="0" data-gloss="${escAttr(clean)}">${esc(clean)}</span>`;
  });
}
function normalizeTables(src) {
  const lines = src.split('\n');
  const out = [];
  let inFence = false;
  let fenceMarker = '';
  const isDelimiter = (line) => /^\s*\|?\s*:?-{2,}/.test(line) && line.includes('-');
  const isRow = (line) => line.trim().startsWith('|');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = line.match(/^\s*(```+|~~~+)/);
    if (fence) {
      if (!inFence) { inFence = true; fenceMarker = fence[1][0]; }
      else if (fence[1][0] === fenceMarker) { inFence = false; fenceMarker = ''; }
      out.push(line);
      continue;
    }
    if (inFence) { out.push(line); continue; }
    const next = lines[i + 1];
    if (line.includes('|') && next && isDelimiter(next)) {
      if (out.length && out[out.length - 1].trim() !== '') out.push('');
      out.push(line, next);
      let j = i + 2;
      while (j < lines.length && isRow(lines[j])) { out.push(lines[j]); j++; }
      if (j < lines.length && lines[j].trim() !== '' && !isRow(lines[j])) out.push('');
      i = j - 1;
      continue;
    }
    out.push(line);
  }
  return out.join('\n');
}
function preprocessGloss(src, env) {
  const lines = src.split('\n');
  const out = [];
  let inFence = false;
  let fenceMarker = '';
  let inMathBlock = false;
  const stripGlossMath = (text) => text.replace(/\*\(chú thích:[\s\S]*?\)\*/g, '');
  const replaceGloss = (text) => replaceGlossInText(text, env);
  for (const line of lines) {
    const fence = line.match(/^\s*(```+|~~~+)/);
    if (fence) {
      if (!inFence) { inFence = true; fenceMarker = fence[1][0]; }
      else if (fence[1][0] === fenceMarker) { inFence = false; fenceMarker = ''; }
      out.push(line);
      continue;
    }
    if (inFence) { out.push(line); continue; }
    const trimmed = line.trim();
    if (inMathBlock) {
      out.push(stripGlossMath(line));
      if (trimmed.includes('$$')) inMathBlock = false;
      continue;
    }
    if (trimmed.startsWith('$$')) {
      const singleLine = trimmed.length > 4 && trimmed.slice(2).includes('$$');
      out.push(stripGlossMath(line));
      if (!singleLine) inMathBlock = true;
      continue;
    }
    let i = 0;
    let result = '';
    while (i < line.length) {
      const ch = line[i];
      if (ch === '`') {
        let n = 0;
        while (line[i + n] === '`') n++;
        const tick = '`'.repeat(n);
        const close = line.indexOf(tick, i + n);
        if (close >= 0) { result += line.slice(i, close + n); i = close + n; }
        else { result += tick; i += n; }
        continue;
      }
      if (ch === '$') {
        let j = i + 1;
        while (j < line.length) {
          if (line[j] === '\\') { j += 2; continue; }
          if (line[j] === '$') break;
          j++;
        }
        if (j < line.length && line[j] === '$') {
          result += stripGlossMath(line.slice(i, j + 1));
          i = j + 1;
        } else { result += '$'; i++; }
        continue;
      }
      let j = i;
      while (j < line.length && line[j] !== '`' && line[j] !== '$') j++;
      result += replaceGloss(line.slice(i, j));
      i = j;
    }
    out.push(result);
  }
  return out.join('\n');
}

function makeHrefResolver(topic, section, lesson) {
  return (raw = '') => {
    const href = String(raw).trim();
    if (!href) return href;
    if (/^(https?:|mailto:|tel:|data:)/i.test(href) || href.startsWith('#') || href.startsWith('/')) return href;
    let [targetRaw, hash = ''] = href.split('#');
    let target = targetRaw;
    try { target = decodeURI(targetRaw); } catch {}
    const hashPart = hash ? `#${hash}` : '';
    if (target.endsWith('.md')) {
      const candidates = [
        path.resolve(lesson._dir, target),
        path.resolve(section._dir, target),
        path.resolve(topic._dir, 'content', target),
      ];
      for (const abs of candidates) {
        const hit = lessonPathIndex?.get(abs) || lessonPathIndex?.get(path.dirname(abs));
        if (hit) return `/topics/${hit.topicId}/sections/${hit.sectionId}/lessons/${hit.lessonId}${hashPart}`;
      }
      return href;
    }
    // Relative resource/file link inside lesson
    for (const base of [lesson._dir, section._dir]) {
      const abs = path.resolve(base, target);
      if (abs.startsWith(lesson._dir + path.sep)) {
        const rel = path.relative(lesson._dir, abs).split(path.sep).join('/');
        return `/api/resources/${topic.id}/${section.id}/${lesson.id}/${encodePath(rel)}${hashPart}`;
      }
    }
    return href;
  };
}

async function renderMarkdown(markdown, ctx) {
  await ensureHighlighter();
  if (!MD_STATE.md) MD_STATE.md = createMd();
  const env = {
    toc: [], warnings: ctx.warnings || [],
    topicId: ctx.topic.id, sectionId: ctx.section.id, lessonId: ctx.lesson.id,
    lessonDir: ctx.lesson._dir, sectionDir: ctx.section._dir, topicDir: ctx.topic._dir,
    resolveHref: makeHrefResolver(ctx.topic, ctx.section, ctx.lesson),
  };
  const source = normalizeTables(preprocessGloss(markdown, env));
  const html = MD_STATE.md.render(source, env);
  return { html, toc: env.toc, warnings: env.warnings };
}

function resourceFiles(lessonDir) {
  const files = walk(lessonDir)
    .filter((f) => f.rel !== 'content.md' && f.rel !== 'quiz.json' && !f.rel.startsWith('extra/') && !f.rel.startsWith('assets/') && !f.rel.startsWith('.'))
    .map((f) => ({ p: f.rel, size: fs.statSync(f.abs).size }));
  files.sort((a, b) => a.p.localeCompare(b.p));
  return files;
}

const RESOURCE_PREVIEW_MAX_BYTES = 200_000;
const RESOURCE_PREVIEW_LANG = {
  '.py': 'python', '.pyi': 'python',
  '.js': 'javascript', '.mjs': 'javascript', '.cjs': 'javascript', '.jsx': 'jsx',
  '.ts': 'typescript', '.mts': 'typescript', '.cts': 'typescript', '.tsx': 'tsx',
  '.json': 'json', '.jsonl': 'json', '.ipynb': 'json',
  '.md': 'markdown', '.markdown': 'markdown',
  '.sh': 'bash', '.bash': 'bash', '.zsh': 'bash',
  '.yml': 'yaml', '.yaml': 'yaml', '.toml': 'toml',
  '.c': 'c', '.h': 'c', '.cpp': 'cpp', '.cc': 'cpp', '.cxx': 'cpp', '.hpp': 'cpp', '.hh': 'cpp',
  '.rs': 'rust', '.java': 'java', '.jl': 'julia', '.s': 'asm', '.asm': 'asm',
  '.sql': 'sql', '.css': 'css', '.html': 'html', '.htm': 'html', '.xml': 'xml',
  '.vue': 'vue', '.txt': 'text', '.csv': 'text', '.tsv': 'text',
  '.lldb': 'text', '.log': 'text', '.ini': 'text', '.cfg': 'text', '.conf': 'text',
};

export async function renderResourcePreview(absPath, relPath) {
  const ext = path.extname(relPath).toLowerCase();
  const language = RESOURCE_PREVIEW_LANG[ext];
  if (!language) return null;
  let stat;
  try { stat = fs.statSync(absPath); } catch { return null; }
  if (!stat.isFile() || stat.size > RESOURCE_PREVIEW_MAX_BYTES) return null;
  const buf = fs.readFileSync(absPath);
  if (buf.includes(0)) return null;
  const code = buf.toString('utf8').replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n+$/, '');
  await ensureHighlighter();
  const lang = loadedLangs.has(language) ? language : 'text';
  let html;
  try {
    html = highlighter.codeToHtml(code, { lang, theme: 'kasio-dem' });
  } catch {
    html = `<pre><code>${esc(code)}</code></pre>`;
  }
  // Shiki puts newlines between line spans; the viewer renders lines as blocks.
  html = html
    .replace(/<\/span>\n<span class="line">/g, '</span><span class="line">')
    .replace(/<\/span>\n<\/code>/, '</span></code>');
  const lines = code.length ? code.split('\n').length : 0;
  return {
    language,
    langLabel: LANG_LABELS[language] || (language === 'text' ? 'Văn bản' : language.toUpperCase()),
    lines,
    html,
  };
}

export async function getLessonDetail(topicId, sectionId, lessonId) {
  const topic = findTopic(topicId);
  if (!topic) return null;
  const section = findSection(topic, sectionId);
  if (!section) return null;
  const lesson = findLesson(topic, section, lessonId);
  if (!lesson) return null;
  const raw = fs.readFileSync(path.join(lesson._dir, 'content.md'), 'utf8');
  const { body } = parseFrontmatterFile(raw);
  const warnings = [];
  const rendered = await renderMarkdown(body, { topic, section, lesson, warnings });

  // extra pages (same lesson, not separate progress)
  const extras = [];
  const extraDir = path.join(lesson._dir, 'extra');
  if (fs.existsSync(extraDir)) {
    const files = fs.readdirSync(extraDir).filter((f) => f.endsWith('.md')).sort();
    for (const file of files) {
      const rawExtra = fs.readFileSync(path.join(extraDir, file), 'utf8');
      const parsed = parseFrontmatterFile(rawExtra);
      const fm = extraFrontmatterSchema.safeParse({ id: file.replace(/\.md$/, ''), ...parsed.data });
      if (!fm.success) continue;
      const extraRender = await renderMarkdown(parsed.body, { topic, section, lesson, warnings });
      extras.push({
        id: fm.data.id || file.replace(/\.md$/, ''),
        title: fm.data.title,
        order: fm.data.order,
        html: extraRender.html,
        toc: extraRender.toc,
      });
    }
    extras.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  }

  const idx = section.lessons.findIndex((l) => l.id === lesson.id);
  const prev = idx > 0 ? section.lessons[idx - 1] : null;
  const next = idx >= 0 && idx < section.lessons.length - 1 ? section.lessons[idx + 1] : null;
  const mapLesson = (l) => l ? {
    id: l.id, uid: l.uid, title: l.title, numLabel: l.numLabel, summary: l.summary, durationMin: l.durationMin,
  } : null;

  return {
    topic: {
      id: topic.id, title: topic.title, description: topic.description, theme: topic.theme,
      sectionLabel: topic.sectionLabel, sectionLabelPlural: topic.sectionLabelPlural, lessonLabel: topic.lessonLabel,
      stats: topic.stats,
    },
    section: {
      id: section.id, title: section.title, short: section.short, description: section.description,
      numLabel: section.numLabel, color: section.color, region: section.region,
      lessonCount: section.lessonCount, minutes: section.minutes, hours: section.hours,
      lessons: section.lessons.map((l) => ({
        id: l.id, uid: l.uid, legacyId: l.legacyId, title: l.title, order: l.order,
        numLabel: l.numLabel, durationMin: l.durationMin, type: l.type, language: l.language,
        prereq: l.prereq, summary: l.summary, originalUrl: l.originalUrl,
        quizCount: l.quizCount, hasCode: l.hasCode, hasOutputs: l.hasOutputs,
      })),
    },
    lesson: {
      id: lesson.id, uid: lesson.uid, legacyId: lesson.legacyId, title: lesson.title, order: lesson.order,
      numLabel: lesson.numLabel, durationMin: lesson.durationMin, type: lesson.type, language: lesson.language,
      prereq: lesson.prereq, summary: lesson.summary, originalUrl: lesson.originalUrl,
      quizCount: lesson.quizCount, hasCode: lesson.hasCode, hasOutputs: lesson.hasOutputs,
    },
    html: rendered.html,
    toc: rendered.toc,
    quiz: { questions: lesson._quiz },
    extras,
    resources: { files: resourceFiles(lesson._dir) },
    prev: mapLesson(prev),
    next: mapLesson(next),
    legacy: { topicId: topic.id, sectionId: section.id, lessonLegacyId: lesson.legacyId },
    warnings,
  };
}
