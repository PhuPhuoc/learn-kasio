# Writing guide

Reference for `kasio-content-write`. The repository's schema/validator are the
ultimate source of truth; if this guide and `docs/CONTENT_SPEC.md`,
`shared/content-schema.ts`, or `scripts/validate-content.ts` disagree, follow the
repository files.

## 1. `content.md` template

```markdown
---
schema: 1
id: basic-network-config
title: Basic Network Configuration
order: 1
numLabel: "01"
durationMin: 30
type: Practice
language: Linux, Bash
prereq: Basic command-line familiarity
summary: Configure IP, gateway, and DNS on a Linux host.
originalUrl: https://example.com/source
---

Short opening: the problem the learner faces and what this lesson enables.
Define difficult terms at first use with the exact tooltip syntax:
*(chú thích: short one-sentence explanation)*.

## Learning objectives

- Describe an observable outcome (not a vague "understand...").
- ...

## Problem

Context, constraints, and when this knowledge matters.

## Concepts

Structured explanation with a comparison table, formula, or diagram when needed.

| Concept | Meaning | Notes |
|---|---|---|
| ... | ... | ... |

## Practice

### Step 1. ...

```bash
# copyable command
```

Expected result when available from the source: ...

## Common pitfalls

- ...

## Summary

- ...

## Self-check

- ...
```

- Never use a `#` H1 in the body; the page renders `title` from frontmatter.
- Keep only sections that serve the lesson; do not pad simple lessons.
- Use concise, stable headings so the table of contents and anchors remain
  useful. Avoid duplicate headings in one lesson.

## 2. Frontmatter

| Field | Required | Notes |
|---|---|---|
| `schema` | recommended | `1` |
| `id` | yes | must equal the lesson directory name; slug `^[a-z0-9][a-z0-9-]*$` |
| `title` | yes | display title; no trailing period |
| `order` | recommended | sequence inside the section (usually starts at 1) |
| `numLabel` | recommended | display string such as `"01"` |
| `durationMin` | recommended | positive integer; defaults to 45 if omitted |
| `type` | optional | e.g. Theory, Practice, Capstone (localized as needed) |
| `language` | optional | main language/technology (`Python`, `Bash`, ...) |
| `prereq` | optional | string; use `""` when none |
| `summary` | optional | one-sentence description; `""` allowed |
| `originalUrl` | optional | primary source URL when it exists; never invent one |
| `legacyId` | optional | only for migrating legacy progress |

YAML tips: quote values containing `:` or starting with digits/special
characters (`numLabel: "01"`); keep UTF-8 and valid YAML.

## 3. Supported Markdown

- **Formulas**: inline `$E=mc^2$`, block `$$...$$`. Keep `$` delimiters balanced
  and use standard KaTeX-compatible LaTeX.
- **Code**: fenced blocks with a language (`python`, `bash`, `json`, `yaml`,
  `ts`, `sql`, `http`, `dockerfile`, ...). Keep short snippets inline; move
  longer/runnable code to `code/` and link via `/api/resources/...`.
- **Diagrams**: ` ```mermaid ` fences with valid Mermaid syntax. For complex
  original diagrams, keep the image and a short description instead of
  recreating them inaccurately.
- **Glossary tooltip**: use the exact syntax
  `*(chú thích: short explanation)*` at the first occurrence of a difficult
  term. Do not overuse it. (The literal marker word is required by the current
  renderer even in non-Vietnamese content; verify rendering if this changes.)
- **Limited HTML**: `<details><summary>...</summary> ... </details>` is fine
  for optional content. Never use `<script>`, `<iframe>`, `<style>`, inline
  event handlers, forms, or arbitrary embeds.
- **Images**: `![Descriptive alt](assets/name.png)`. The loader resolves images
  in this order: lesson `assets/` → section `assets/` → topic
  `content/assets/`. Images are served through `/api/media/...` after login and
  must not be placed under `public/`. Use ASCII kebab-case filenames and keep
  enough resolution to read.
- **Internal links**: relative links to other `.md` files are mapped by the
  loader to lesson routes; verify targets exist. Keep full URLs for external
  sources.
- **Tables**: use GFM tables; avoid giant prose inside table cells.
- **Attribution**: when using multiple sources or needing evidence, add a
  `## References` section at the end with URLs/document names plus page/slide
  references. Never fabricate citations.

## 4. `quiz.json`

```json
{
  "questions": [
    {
      "stage": "pre",
      "question": "Which statement about the concept is correct?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct": 1,
      "explanation": "Briefly explain why B is correct and the others are not."
    }
  ]
}
```

- `correct` is a 0-based index. Recount after arranging options.
- Minimum 2 options (prefer 4). Avoid ambiguous answers, "all of the above",
  and trick questions beyond the lesson.
- `stage` is optional (`pre` / `post`); `explanation` should teach, not just
  restate the answer.
- Use the target language, UTF-8, valid JSON (no trailing commas/comments).
- Quizzes are practice only: no stored grades, no effect on lesson completion.

## 5. `extra/<page-id>.md`

```markdown
---
title: Quick checklist
order: 1
---

## Purpose

Supplementary reading within the same lesson — not a separate lesson and not
counted toward progress.

## Content

...
```

- `page-id` is the filename without `.md`, lowercase slug.
- Good candidates: checklists, cheat sheets, FAQ, troubleshooting, deeper
  dives, lookup tables, optional extended exercises.
- Use `##` for major sections; image/code rules match `content.md`.

## 6. `code/`, `outputs/`, and resources

- `code/`: practice code (`.py`, `.ts`, `.sh`, `.yaml`, ...), preferably runnable
  with brief comments; no secrets or machine-specific paths.
- `outputs/`: genuine sample outputs/prompts/results from the source or from
  runs you actually performed. Never fabricate outputs; note whether they were
  verified.
- Link resources from lesson markdown using
  `` `/api/resources/<slug>/<section-id>/<lesson-id>/code/<file>` `` with the
  exact relative file path.
- Every file outside `content.md`, `quiz.json`, `extra/`, and `assets/` shows up
  in the lesson's **Code & samples** section automatically. Keep the tree tidy
  with clear names.

## 7. Source fidelity and quality

- **Fidelity**: cross-check numbers, formulas, proper names, and code against
  `extracted.md` and the mapped page/slide. Do not add unverified specifics;
  mark extra illustrative examples clearly.
- **Never invent** links, versions, benchmarks, command output, or citations.
  If the source is ambiguous, state that the source does not specify it.
- **Translate and edit**: natural target-language prose with consistent
  terminology; keep original technical terms in parentheses when useful. Never
  translate code, CLI commands, API names, identifiers, or product names.
- **Transform, don't copy verbatim**: reorganize around learning objectives and
  add accurate explanations; do not dump entire web pages/books.
- **No placeholders**: no `TODO`, "to be added later", empty sections, or lorem
  ipsum. Report unresolved gaps in the handoff instead of inventing content.
- **Media rights/privacy**: only use assets the user supplied or that are
  clearly licensed; record attribution when needed; never embed trackers or
  scripts. Remove secrets/PII from source examples and note redactions.

## 8. Per-lesson checklist

- [ ] Frontmatter matches schema; `id` matches directory; `title`/`order`/
      `numLabel` match the outline.
- [ ] Includes learning objectives, core explanation, practice/examples, and
      summary/review.
- [ ] Every referenced image exists under the right `assets/` directory.
- [ ] Code fences have languages; `code/` files are linked correctly; outputs
      are real.
- [ ] `quiz.json` parses, indexes are valid, and answers are correct.
- [ ] `extra/*.md` has `title` and is treated as supplementary, not a lesson.
- [ ] No TODOs/placeholders, no raw dumps, no secrets.
- [ ] Coverage progress updated in `.kasio-work/<slug>/`.
