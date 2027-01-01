---
name: kasio-content-outline
description: >-
  Design a Kasio topic structure from extracted sources: decide topic.yaml
  metadata, sections, lessons, extras, quizzes/code/assets, optional regions,
  and a source-to-lesson coverage map; write outline.md and create the YAML
  skeleton under topics/<slug>/. Use after ingestion or whenever a topic needs
  an outline before authoring lessons.
---

# Kasio Content Outline

Stage 2 of `kasio-content-pipeline`. Turn extracted sources into a clear
**content package blueprint** before writing lessons.

## Prerequisites

- Read `docs/CONTENT_SPEC.md`, `docs/ADD_TOPIC.md`, and
  `.agents/skills/kasio-content-outline/references/outline-template.md`.
- Have `.kasio-work/<slug>/source-manifest.md` and
  `.kasio-work/<slug>/sources/*/extracted.md` from ingestion. If sources are
  small and no extraction exists, you may read them directly, but still record
  provenance and working notes as in the ingest stage.
- Confirm the target language (default: Vietnamese), desired title, and whether
  a custom UI is requested. Do not ask again about minor choices you can decide
  and document as assumptions.

## Output contract

```text
.kasio-work/<slug>/outline.md          # detailed plan + coverage map
topics/<slug>/topic.yaml               # valid schema
topics/<slug>/content/sections/<section-id>/section.yaml
```

- Do not create `content.md`, `quiz.json`, or `extra/` yet; the write stage owns
  those.
- Never blindly overwrite an existing topic; see **Updating an existing topic**
  below.

## Decisions to settle in the outline

1. **Topic**: `id/slug` (lowercase kebab, matches the directory name, unique
   across `topics/`), `title`, `description`, `order`,
   `sectionLabel`/`sectionLabelPlural` (localized display labels; use the
   repository defaults for the target language, or `Phase`/`Module` when the
   source/user wants), `lessonLabel` (localized equivalent, e.g. `Lesson`),
   `theme` (default
   `default`; use `kasio` only for the Kasio dark theme or another explicitly
   chosen theme).
2. **Sections**: group by genuine chapters/modules/phases rather than raw page
   ranges. Each section needs `id`, `order` (0-based for new topics),
   `numLabel` (for example `"00"`, `"01"`), `title`, `short` (1–4 words for the
   sidebar), `description`, `prereq` when relevant, and `startCommand` only if
   the course/source actually has a start command.
3. **Lessons**: one lesson should represent one clear learning outcome, usually
   10–45 minutes. Do not collapse a whole chapter into a giant lesson or split
   into one-minute fragments. Record `order` (1-based), `numLabel` (for example
   `"01"`), title, `type` (e.g. Theory/Practice/Capstone or localized
   equivalent),
   `durationMin`, `language` when relevant, `prereq`, `summary`, and source
   references.
   - If the source already has one file per lesson: usually one file becomes one
     lesson unless it is very long or mixes unrelated topics.
   - If the source is a large Markdown/PDF document: split by major H2/chapters.
   - Merge overlapping material across sources; when sources conflict, state
     how you will resolve it.
4. **Extra / quiz / code / outputs / assets**:
   - `extra/*.md`: supplementary reading inside the same lesson (checklists,
     cheat sheets, deeper dives, troubleshooting, FAQ, reference tables). These
     are **not** standalone lessons and do not count toward lesson progress.
     Record the planned page-id.
   - `quiz.json`: attached to a lesson. Plan question count/types when the
     source includes quiz questions or the lesson outcomes justify review
     questions; do not create a standalone "quiz lesson".
   - `code/`: externalize snippets that are long, standalone, or runnable. Keep
     short snippets inline in `content.md`. `outputs/` holds sample outputs
     present in the source.
   - `assets/`: images/diagrams to copy and rename; map them to source
     `media/...` files.
   - All of these are optional; never invent them just to hit a quota.
5. **Regions** (optional): only when the topic has several meaningful section
   groups. Each region needs `id`, `name`, `color` (`c1`–`c6`), optional
   `range`, `blurb`, and `sections` referencing existing section IDs. For small
   topics (1–3 sections) omit regions; the fallback UI still works.
6. **Coverage map**: map every meaningful source part to a lesson/extra or to an
   explicit skip decision with a reason (boilerplate, duplicate, outdated, out
   of scope, unreadable). Do not omit important content without documenting why.

## Updating an existing topic

If `topics/<slug>/` already exists:

- Preserve existing sections/lessons and their IDs. Lesson IDs form
  `section-id/lesson-id` keys in the `lesson_progress` DB table; changing them
  loses progress association unless a DB migration exists.
- Plan a diff: keep existing items, add/edit deliberately, and state which IDs
  stay or change with a warning for risky changes. Use `legacyId` only when
  genuine progress migration is needed.
- Write YAML updates only after updating the outline and confirming IDs/schema
  remain safe for existing content.

## Procedure

1. Read the manifest and summarize each `extracted.md`. For long sources, read
   the heading tree and major sections first; note page/slide ranges.
2. Decide metadata, sections, lessons, extras/quizzes/code/assets, and regions.
3. Write `.kasio-work/<slug>/outline.md` using the reference template, including
   section tables, per-section lesson tables, coverage map, risks, and open
   questions.
4. Create directories and skeleton YAML files:
   - `topics/<slug>/topic.yaml`
   - `topics/<slug>/content/sections/<section-id>/section.yaml`
   - Use UTF-8, 2-space indent; quote strings containing `:`, `#`, or leading
     whitespace.
5. Sanity-check:
   - slugs match `[a-z0-9][a-z0-9-]*` and are unique within their level;
   - each YAML `id` matches its directory name;
   - `order`/`numLabel` are unique and follow the intended sequence;
   - every `regions[].sections` entry refers to an existing section.
   - Optionally run `bun run content:validate`: warnings about sections with no
     lessons yet are expected at this stage, but schema/slug/region errors must
     not exist.
6. Hand off to `kasio-content-write` with the path to `outline.md`, `topic.yaml`,
   and an explicit reminder not to change the finalized IDs.

## Completion checklist

- [ ] Outline covers topic metadata plus planned sections, lessons, extras,
      quizzes, code, assets, and regions.
- [ ] Every lesson cites concrete sources (file + page/slide) in the outline.
- [ ] Coverage map accounts for every meaningful source part; skipped parts
      include reasons.
- [ ] No empty lessons, duplicate IDs, or dangling region references.
- [ ] `topic.yaml` and all `section.yaml` files exist and match the schema.
- [ ] Assumptions and decisions needing user review are clearly listed.
