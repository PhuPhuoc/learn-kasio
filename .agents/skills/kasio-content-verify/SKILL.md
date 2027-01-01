---
name: kasio-content-verify
description: >-
  Validate and QA a Kasio content package: run content validation, audit schema,
  coverage, source fidelity, assets, links, quizzes, and optionally perform a
  runtime smoke test. Use after writing content or when asked to check/fix
  content before building or publishing a topic.
---

# Kasio Content Verify

Stage 4 of `kasio-content-pipeline`. Verify that a topic is complete, valid, and
usable; fix root causes or report blockers. Never hide failures.

## Prerequisites

- Read `docs/CONTENT_SPEC.md`, `docs/ADD_TOPIC.md`, and
  `.agents/skills/kasio-content-verify/references/runtime-smoke.md` when doing a
  runtime check.
- Work from the repo root. The validator and schema are authoritative.
- Never touch or delete `data/` (the user's database). Smoke tests must use a
  temporary DB under `.kasio-work/<slug>/`.

## 1. Automated validation

```bash
bun run content:validate
```

- Exit code must be `0`. Fix every error in the topic you are responsible for;
  do not weaken schemas/validators or delete existing unrelated content to make
  errors disappear.
- Review warnings. Missing relative `.md` links and empty sections must be
  resolved or explicitly reported if the stage is intentionally partial.
- Re-run after fixes. Do not report success with unchecked errors.

## 2. Structure and coverage audit

- Compare `topics/<slug>/` and `.kasio-work/<slug>/outline.md`:
  - `topic.yaml`, every `section.yaml`, every planned lesson, extra, quiz, code
    file, output, and asset exists; no missing or accidental extra items.
  - Every `id` in YAML/frontmatter matches its directory; slugs are valid and
    unique; `order`/`numLabel` are consistent; region references exist.
  - `originalUrl` and source mapping are present/accurate when sources had URLs;
    no fabricated citations.
  - Coverage map has no unaccounted meaningful source content; skipped material
    has a documented reason.
- Check for unfinished material: `TODO`, placeholders, empty sections, stub
  lessons, lorem ipsum, duplicated whole articles, leftover extraction markers
  (`<!-- page: ... -->`, `<!-- slide: ... -->`, `[NEEDS VISUAL REVIEW]`) in
  published content.

## 3. Content quality and technical checks

- **Frontmatter/schema**: required fields, types, `durationMin` positive int,
  quotes around `numLabel`, valid UTF-8, valid YAML/JSON.
- **Fidelity**: spot-check numbers, formulas, commands, API names, versions,
  and code against `sources/.../extracted.md` and page/slide references. Flag
  unsupported claims or invented details.
- **Completeness/teachability**: each lesson has clear objectives, explanation,
  examples/practice where relevant, and summary/review; quizzes/exercises match
  the lesson scope.
- **Markdown/rendering**: headings use `##`/`###` (no body H1); fenced code
  blocks are closed and tagged; Mermaid syntax looks valid; KaTeX `$...$` /
  `$$...$$` delimiters are balanced and formulas are syntactically plausible;
  gloss syntax matches the renderer (`*(chú thích: ...)*`); no unsupported
  HTML/scripts/iframes/event handlers.
- **Assets/links**: images referenced in `content.md`/extras exist under lesson,
  section, or topic `content/assets/`; relative `.md` links resolve; resource
  links `/api/resources/<slug>/<section>/<lesson>/<path>` match real files;
  no content/assets placed under `public/`.
- **Quiz**: JSON schema valid; `correct` indexes within options; options
  non-empty; no duplicate/ambiguous choices; answers and explanations correct.
- **Extras**: each `extra/*.md` has required `title`; treated as supplementary,
  not counted as lessons/progress.
- **Language/style**: target language consistent, natural, understandable;
  terminology consistent; no translation of code/commands; no trailing junk
  from sources.
- **Safety**: no secrets, tokens, passwords, PII; media rights respected.

## 4. Runtime smoke test (when feasible)

Follow `.agents/skills/kasio-content-verify/references/runtime-smoke.md`.
Always use a temporary DB (`DB_PATH=.kasio-work/<slug>/verify.db`), a free port,
and stop the server + clean only your temp files when finished. Never kill or
reuse the user's dev server or delete `data/`.

Check at least: health endpoint, landing/topic pages, one lesson render,
assets/media, quiz presence in API/HTML, and search indexing. If browser tooling
is unavailable, use HTTP/API checks and note the limitation.

## 5. Fix and report

- Fix issues at the root (wrong ID, broken path, schema violation, source gap)
  and rerun checks. If a fix requires changing IDs that have progress or
  rewriting planner decisions, stop and report the migration impact instead of
  silently changing them.
- Write `.kasio-work/<slug>/qa-report.md`:
  - scope/topic, date, files changed;
  - commands run and results;
  - coverage summary compared with outline;
  - remaining warnings, content uncertainties, and anything the user must
    review;
  - final verdict: `PASS` only when validator exits 0 and coverage/QA checks
    pass (or documented user-approved exceptions exist).
- Return a concise summary to the caller, including paths and verdict.
