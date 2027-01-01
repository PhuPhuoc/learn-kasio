# Outline template

Use for `.kasio-work/<slug>/outline.md`. Replace bracketed placeholders; drop
sections that do not apply (regions, extras, etc.).

```markdown
# Outline — <topic title>

## 1. General decisions

- Slug: `<slug>`
- Title: <title>
- Description: <1–2 sentences>
- Target language: Vietnamese | English | other
- Labels: sectionLabel=`Chapter`, sectionLabelPlural=`Chapters`, lessonLabel=`Lesson` (localize for the target language)
- Theme: `default` | `kasio` | other
- Custom UI: no (use fallback) | yes (planned for UI stage)
- Sources used: `01-...`, `02-...`
- Assumptions: ...

## 2. Regions (optional)

| id | name | color | range | sections | blurb |
|---|---|---|---|---|---|

## 3. Sections

| order | id | numLabel | title | short | sources | section goal |
|---:|---|---|---|---|---|---|
| 0 | `fundamentals` | `00` | ... | ... | `01` p1–20 | ... |

## 4. Lessons & extras

### Section `<section-id>` — <title>

| order | lesson id | numLabel | title | type | minutes | sources | quiz | extras | code/assets | notes |
|---:|---|---|---|---|---:|---|---|---|---|---|
| 1 | `lesson-01` | `01` | ... | Practice | 25 | `01` slides 3–8 | 4 questions | `quick-check` | code/main.py | ... |

## 5. Coverage map

| Source | Location | Disposition | Destination / skip reason |
|---|---|---|---|
| `01-doc.pdf` | p1–2 | used | intro → `lesson-01` |
| `01-doc.pdf` | p40 | skipped | outdated appendix |

## 6. Risks & open questions

- ...
```

## Value conventions

### `topic.yaml`

```yaml
schema: 1
id: networking
title: Networking Fundamentals
description: Computer networking from the OSI model to TLS.
order: 2
sectionLabel: Chapter
sectionLabelPlural: Chapters
lessonLabel: Lesson
theme: default
regions:
  - id: basics
    name: Basics
    color: c1
    range: 01–03
    blurb: ...
    sections:
      - networking-basics
      - application-layer
```

- Topic `order` controls display order on the home page. For a new topic,
  choose a number greater than existing topics (inspect `topics/*/topic.yaml`).
- Names and IDs must be unique across topics. Slugs are at most 100 characters
  and must match `^[a-z0-9][a-z0-9-]*$`.
- Quote strings containing `:` or starting with special characters.

### `section.yaml`

```yaml
schema: 1
id: networking-basics
numLabel: "01"
title: Networking Basics
short: Basics
description: Foundational computer networking concepts.
prereq: None
order: 0
```

- `order` is 0-based for sections unless updating an existing topic with a
  different convention.
- `numLabel` should be a padded string (`"00"`, `"01"`) for stable display.
- Add `startCommand` only when a real command exists; use an empty string for
  `prereq` when there is none.

### Lesson IDs

- Derive slugs from titles (lowercase, ASCII, hyphen-separated), keeping them
  concise and stable. Avoid numeric prefixes in IDs when possible; the display
  order uses `order`/`numLabel`.
- The `id` in `content.md` frontmatter must exactly match the lesson directory
  name.
- Never rename existing `section-id`/`lesson-id` values once learners have
  progress, unless a DB migration is included.

### `extra` page IDs

- The filename in `extra/` without `.md`, lowercase slug.
- Use for supplementary reading that must not become a standalone lesson or
  count toward progress.
- Record planned page IDs in the outline so the writer creates the right files.

## Lesson-splitting heuristics

- Aim for one clear learning outcome per lesson; avoid tiny lessons (< 5
  minutes of real content) or huge lessons (> ~60 minutes) when a natural split
  exists.
- Do not create a section just to hold one tiny lesson unless the source/course
  actually has that chapter.
- Long reference material, lookup tables, checklists, and extra practice belong
  in `extra` or `quiz.json`, not as standalone lessons.
- Preserve a sensible pedagogical order (foundations → concepts → practice →
  advanced), even if the source order is messy; document any reordering.
