---
name: kasio-content-pipeline
description: >-
  End-to-end workflow that turns raw source material (PDF, PPTX, DOCX, EPUB,
  HTML/web pages, or messy Markdown collections) into a valid Kasio topic under
  topics/<slug>/ following docs/CONTENT_SPEC.md. Use when the user wants to
  import or build a complete topic from source documents: run the skills in
  order — kasio-content-ingest, kasio-content-outline, kasio-content-write,
  kasio-content-verify — and only build a custom UI layer when explicitly asked.
---

# Kasio Content Pipeline

Goal: produce a complete, schema-valid, source-faithful content package from raw
inputs without fabricating facts, and pass `bun run content:validate`.

## 0. Before starting

- Locate the repo root: the directory containing `docs/CONTENT_SPEC.md` and
  `scripts/validate-content.ts`. If you cannot find it, stop and ask the user.
- Read `docs/CONTENT_SPEC.md` and `docs/ADD_TOPIC.md`. The actual schema in
  `shared/content-schema.ts` and the validator remain authoritative if they
  differ from prose.
- **Default input inbox**: the user normally drops raw source folders under
  `sources/<slug>/` at the repo root (each subfolder is one topic; ignore
  `sources/README.md`). If the user says they added material but gives no path,
  inspect `sources/` first. If exactly one topic folder is present (or one new
  one), infer `<slug>` from its folder name; ask only if it is ambiguous.
  Never modify or delete the raw files in `sources/`.
- Minimum inputs: source paths or URLs (or the `sources/<slug>/` inbox folder),
  topic title or slug (if known), target language (default: Vietnamese for this
  repo), and whether a custom UI is requested.
- Only ask the user when missing information blocks execution (unreadable
  sources, slug collision, or a request to change IDs that already have learner
  progress). For minor choices, decide, proceed, and record assumptions in
  `.kasio-work/<slug>/outline.md`.
- Never delete or modify `data/` (the user's database). For runtime checks, use
  a temporary database such as `DB_PATH=.kasio-work/<slug>/verify.db`.

## 1. Required sequence

Run the stages in order. If your agent supports invoking skills, invoke them;
otherwise read each `.agents/skills/<name>/SKILL.md` file directly and follow it.

1. **`kasio-content-ingest`** — Read every source from `sources/<slug>/` (or the
   paths the user supplied), extract into working Markdown with provenance.
   Required outputs:
   `.kasio-work/<slug>/source-manifest.md` and
   `.kasio-work/<slug>/sources/<nn>-<source-slug>/extracted.md`,
   `extraction-notes.md`, and `media/` when present.
   Stop if sources are unreadable or the user only asked for extraction.

2. **`kasio-content-outline`** — Build `.kasio-work/<slug>/outline.md` from the
   manifest and extracts: decide topic.yaml metadata, sections, lessons, extras,
   quizzes/code/assets, optional regions, and a source-to-lesson coverage map.
   Then create `topics/<slug>/topic.yaml` and
   `content/sections/<section-id>/section.yaml` files. Check for existing topic
   collisions; never overwrite blindly. In update mode, preserve existing
   section/lesson IDs that have progress.

3. **`kasio-content-write`** — Author every lesson from the outline:
   `content.md`, `quiz.json`, `extra/*.md`, `code/`, `outputs/`, and `assets/`.
   Use the extracted sources as the factual basis. Update coverage status; do
   not leave stubs, TODOs, or fabricated content.

4. **`kasio-content-verify`** — Run `bun run content:validate` and fix errors
   until it passes; check coverage, content quality, assets/links, and quizzes;
   run a render/smoke test when possible. Write
   `.kasio-work/<slug>/qa-report.md`. Never claim completion while errors or
   unapproved content gaps remain.

5. **`kasio-topic-ui`** — Only when the user explicitly requests a custom UI.
   Default to the shared fallback UI; build a Nuxt layer under
   `topics/<slug>/ui/` only after content passes validation.

## 2. Shared conventions

- Raw inputs (user-owned, left untouched) normally live under
  `sources/<slug>/` (gitignored except `README.md`). Working scratch area:
  `.kasio-work/<slug>/` (gitignored). Published content lives under
  `topics/<slug>/`.
- Every fact must be traceable to provenance (file/page/slide/URL). Never
  fabricate metrics, formulas, APIs, versions, command output, or citations.
- Do not dump entire web pages or books verbatim; rewrite into structured
  learning material and retain provenance via `originalUrl` and source notes.
- Target language: follow the user's request; default to Vietnamese for this
  repo. Never translate code, commands, identifiers, slugs, or product names.
- Source extracts stay in the source language; translation/rewriting happens in
  the write stage.
- IDs (`topic-id`, `section-id`, `lesson-id`) are long-lived because learner
  progress is stored by `section-id/lesson-id`. Do not change existing IDs
  without a database migration.
- Do not modify shared auth/DB/API code while producing content; never place
  content under `public/`.
- With multiple agents/subagents, parallelize only independent lesson
  directories during the write stage. One owner must handle `topic.yaml`,
  `section.yaml`, coverage, and final verification.

## 3. Completion report

Report concisely: topic slug and path `topics/<slug>/`, counts for sections,
lessons, quizzes, extras, and assets, the result of
`bun run content:validate`, any items needing user review, and whether a custom
UI was built.
