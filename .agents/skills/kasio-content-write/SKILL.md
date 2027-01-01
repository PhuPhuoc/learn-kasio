---
name: kasio-content-write
description: >-
  Author a Kasio content package from an outline and extracted sources:
  schema-valid content.md with frontmatter, quiz.json, extra/*.md, code/,
  outputs/, and assets/. Use after the outline and skeleton YAML exist, or
  whenever lessons must be written to docs/CONTENT_SPEC.md without inventing
  facts.
---

# Kasio Content Write

Stage 3 of `kasio-content-pipeline`. Turn the outline into complete learning
content that follows the Kasio content contract and stays faithful to the
sources.

## Prerequisites

- Read `docs/CONTENT_SPEC.md`, `docs/ADD_TOPIC.md`, and
  `.agents/skills/kasio-content-write/references/writing-guide.md`.
- Have `.kasio-work/<slug>/outline.md`, `topics/<slug>/topic.yaml`, all
  `section.yaml` files, and the extracted sources under
  `.kasio-work/<slug>/sources/*/`.
- If the outline or structural YAML is missing, return to
  `kasio-content-outline` first. Do not guess topic structure unless the user
  explicitly asked you to edit one known lesson directory.

## Output contract

For each lesson in the outline:

```text
topics/<slug>/content/sections/<section-id>/<lesson-id>/
  content.md            # REQUIRED — frontmatter + lesson body
  quiz.json             # optional
  extra/<page-id>.md    # optional — supplementary pages within the lesson
  code/                 # optional — runnable/practice code
  outputs/              # optional — sample outputs
  assets/               # optional — lesson-specific images
```

Images may also live in `content/sections/<section-id>/assets/` (section-shared)
or `content/assets/` (topic-shared).

## Authoring procedure

1. **Load only the needed source slice**: read the lesson's outline row and the
   relevant pages/slides from `sources/.../extracted.md` instead of pulling huge
   sources into context. Check referenced `media/` files.
2. **Sketch the lesson internally**: measurable learning objectives, key
   concepts, formulas/examples, practice, pitfalls, summary; decide which
   `extra`, `quiz.json`, `code/`, `outputs/`, and `assets/` the lesson needs per
   the outline.
3. **Write `content.md`**:
   - Include the full schema-1 frontmatter: `id` matching the directory,
     `title`, `order`, `numLabel`, `durationMin`, `type`, `language`, `prereq`,
     `summary`, and `originalUrl`. Never invent `originalUrl`; use `""` when no
     URL exists.
   - Use the chosen target language (default Vietnamese for this repo). Do not
     translate code, commands, API names, product names, or identifiers; explain
     technical terms on first use.
   - Structure clearly: short framing paragraph → `## Learning objectives` /
     localized equivalent → concepts with definitions, formulas, diagrams or
     comparisons → `## Practice` with step-by-step commands and expected
     results when sourced → pitfalls, summary, and review questions as useful.
     Use `##`/`###` headings only; never add an H1 `#` because the page already
     renders the lesson title.
   - Formulas: inline `$...$`, block `$$...$$`, valid KaTeX LaTeX. Re-typeset
     important formulas instead of relying only on screenshots; preserve the
     source formula faithfully.
   - Diagrams: fenced `mermaid` when appropriate; for complex diagrams keep the
     source image plus a concise explanation. Do not invent architecture nodes
     absent from the sources.
   - Glossary tooltips: `*(chú thích: short explanation)*` for difficult terms
     at first occurrence (exact loader syntax; see writing guide).
   - Images: copy from `.kasio-work/.../media/` into the lesson or section
     `assets/` folder; use relative paths `assets/file-name.png` with meaningful
     alt text. Do not hotlink unlicensed images or place assets in `public/`.
   - Avoid unsupported/dangerous HTML (`<script>`, `<iframe>`, `<style>`,
     inline event handlers). Minimal `<details><summary>` is acceptable.
4. **Resources and code**:
   - Keep short illustrative snippets inline in `content.md` with language
     fences.
   - Move long/runnable/multi-file code into `code/` with clear filenames and
     link via `/api/resources/<slug>/<section-id>/<lesson-id>/code/<file>`.
   - Put genuine sample outputs from the source in `outputs/`. Never fabricate
     outputs; if you run/verify something yourself, state the conditions.
   - Never include secrets, tokens, passwords, or PII; redact and note if the
     source contains any.
5. **`extra/*.md`**: frontmatter with required `title` and optional `order`;
   body uses `##`; content is supplementary reading inside the same lesson — not
   a standalone lesson and not counted toward progress. Use the planned
   `page-id`.
6. **`quiz.json`**: valid JSON shaped as `{"questions": [...]}`. Each question
   needs `question`, `options` (>= 2, typically 4), `correct` as a 0-based index,
   ideally `stage` (`pre`/`post`) and `explanation`. Correct answers must be
   factually right per the lesson/sources. Create quizzes only where the outline
   or source supports them; avoid trick questions outside the lesson scope. Quiz
   is for practice only and is not stored as a score.
7. **Update coverage progress**: mark completed lessons/extras/quizzes/assets in
   the outline copy or `.kasio-work/<slug>/progress.md` so verification can
   compare against the plan.
8. **Local check before moving on**: frontmatter parses, images exist, quiz JSON
   is valid, the lesson covers its mapped source sections. If sources are
   missing or contradictory, record the issue instead of inventing content.

## Content principles

- **Fidelity**: every number, definition, formula, command, API, version, and
  result must come from the sources or be explicitly verified. Never invent
  citations or embellish data. Added explanations must be accurate, consistent
  with the source, and marked as illustrative examples when not in the source.
- **Transform, don't dump**: rewrite source material into structured learning
  content; do not paste whole web pages/slides/books. Keep attribution faithful.
- **No placeholders**: no `TODO`, "to be continued", empty sections, or lorem
  ipsum in delivered lessons.
- **Style**: clear, natural prose for learners; consistent terminology; explain
  jargon; retain original English technical terms in parentheses when useful.
- **Boundaries**: do not modify shared app/auth/DB/API code; never put content
  in `public/`; never change finalized IDs with existing progress.
- **Parallel work**: if multiple agents write lessons concurrently, assign
  disjoint lesson directories; do not edit the same `topic.yaml`,
  `section.yaml`, or outline concurrently. Consolidate at the end.

## Handoff

Run `bun run content:validate` at least once when all lessons are written. Fix
errors or hand off to `kasio-content-verify`. Report: counts of lessons, extras,
quizzes, assets, and code files created; output directory; remaining errors or
warnings; and any source uncertainties.
