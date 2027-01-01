# Kasio content skills

Portable [Agent Skills](https://agentskills.io/specification) for converting raw
sources (PDF, PPTX, DOCX, EPUB, HTML/web pages, or messy Markdown collections)
into a Kasio topic content package that conforms to
[`docs/CONTENT_SPEC.md`](../../docs/CONTENT_SPEC.md).

Each skill is a folder containing `SKILL.md` with YAML frontmatter (`name`,
`description`), plus optional `references/` and `scripts/`. Instructions are
written in English; generated learning content defaults to Vietnamese for this
repo unless the user requests another language.

## Skills

| Skill | Stage | Use when |
|---|---|---|
| [`kasio-content-pipeline`](./kasio-content-pipeline/SKILL.md) | Orchestrator | End-to-end request: turn source docs into a complete topic. Runs the stages below in order. |
| [`kasio-content-ingest`](./kasio-content-ingest/SKILL.md) | 1 — Ingest | Extract/normalize raw PDF/PPTX/DOCX/EPUB/HTML/messy Markdown into working Markdown under `.kasio-work/<slug>/sources/`. |
| [`kasio-content-outline`](./kasio-content-outline/SKILL.md) | 2 — Outline | Design `topic.yaml`, sections, lessons, extras, quiz/code/assets, regions, and a source coverage map. |
| [`kasio-content-write`](./kasio-content-write/SKILL.md) | 3 — Write | Author lessons (`content.md`), `quiz.json`, `extra/*.md`, `code/`, `outputs/`, `assets/` from the outline and extracts. |
| [`kasio-content-verify`](./kasio-content-verify/SKILL.md) | 4 — Verify | Run validation, coverage/fidelity/content QA, and optional runtime smoke checks; fix or report. |
| [`kasio-topic-ui`](./kasio-topic-ui/SKILL.md) | 5 — Optional UI | Build a custom Nuxt layer UI under `topics/<slug>/ui/`; only when requested. |

The pipeline is sequential:

```text
sources/<slug>/ (raw files)
  → .kasio-work/<slug>/sources/ (extracts)
  → .kasio-work/<slug>/outline.md
  → topics/<slug>/ (published content)
  → optional topics/<slug>/ui/
```

You can invoke the orchestrator for full imports or invoke individual skills for
partial work.

## Raw source inbox (`sources/<slug>/`)

Drop each new topic's raw materials into a subfolder named after the topic slug
at the repo root:

```text
sources/
  aws-saa/
    course.pdf
    slides.pptx
    notes.md
    urls.txt          # optional: one URL per line
    SOURCES.md        # optional: reading order / source notes
```

- The skills read from `sources/<slug>/` by default; you normally only say
  *"use kasio-content-pipeline on `sources/<slug>/`"* (or just say a folder was
  added).
- Raw files are left untouched; extracts go to `.kasio-work/<slug>/sources/` and
  published content goes to `topics/<slug>/`.
- `sources/*` contents are gitignored by default (only `sources/README.md` is
  tracked) and excluded from the Docker build context. Remove/relax the ignore
  rule if you want to version source documents.
- See `sources/README.md` for the end-user instructions.

## Where agents discover these skills

The canonical, vendor-neutral location is **`.agents/skills/`** at the repo root.
Many Agent Skills clients scan it directly (including OMP, Codex, Cursor, Gemini
CLI, OpenCode, and others). Keep this folder as the single source of truth.

Some clients only scan a tool-specific project folder. If your agent does not
discover `.agents/skills/`, link or copy it into that client's folder:

```bash
# Claude Code
mkdir -p .claude && ln -sfn ../.agents/skills .claude/skills

# GitHub Copilot / VS Code style layouts that expect .github/skills
mkdir -p .github && ln -sfn ../.agents/skills .github/skills

# OMP native folder (optional; OMP also reads .agents/skills)
mkdir -p .omp && ln -sfn ../.agents/skills .omp/skills
```

Do not duplicate the content of the skills; edit only `.agents/skills/`.

## Requirements

- **Bun 1.4.2+** for the project's validator and runtime commands
  (`bun run content:validate`, `bun run typecheck`, `bun run build`, etc.).
- **Python 3** for the bundled extraction helper
  (`kasio-content-ingest/scripts/extract-docs.py`; stdlib only for
  PPTX/DOCX/EPUB/HTML/MD/TXT).
- Optional: `pdftotext`/`pdfinfo` (poppler-utils) or Python `pypdf` for
  text-layer PDFs; `pdftoppm` + `tesseract` or agent vision for scanned PDFs.

## Working conventions

- Raw inputs live in **`sources/<slug>/`** (gitignored contents; never modified
  by the agent).
- Staging artifacts live in **`.kasio-work/<slug>/`** (gitignored):
  - `source-manifest.md`
  - `sources/<nn>-<source-slug>/{extracted.md,extraction-notes.md,media/}`
  - `outline.md`
  - optional `progress.md`, `qa-report.md`
- Published content lives in **`topics/<slug>/`** and must pass
  `bun run content:validate`.
- Authoritative spec/schema:
  - `docs/CONTENT_SPEC.md`
  - `docs/ADD_TOPIC.md`
  - `shared/content-schema.ts`
  - `scripts/validate-content.ts`
- Never delete or modify `data/` (the live SQLite DB). Runtime checks use
  temporary databases under `.kasio-work/<slug>/`.
- Never fabricate facts, citations, formulas, commands, or outputs; keep
  provenance from source to lesson.
- Do not rename existing lesson/section IDs that may have learner progress.

## Example prompts

```text
Use kasio-content-pipeline on sources/aws-saa/ to create a new Kasio topic
with slug "aws-saa", written in Vietnamese. No custom UI yet.
```

```text
Use kasio-content-ingest to extract and normalize sources/terraform/ into
.kasio-work/terraform/sources/ and report any unreadable formulas or images.
```

```text
Use kasio-content-outline to propose sections/lessons for the extracted
kubernetes sources. Keep existing IDs if the topic already exists.
```

```text
Use kasio-content-write to write the lessons planned in
.kasio-work/kubernetes/outline.md, then run kasio-content-verify.
```

```text
Use kasio-topic-ui to build a custom Kasio learning UI for topic "<slug>"
after its content passes validation.
```

## Maintenance

- When the content schema or validator changes, update the references in
  `kasio-content-write` / `kasio-content-outline` so they stay aligned with
  `docs/CONTENT_SPEC.md` and `shared/content-schema.ts`.
- Keep each `SKILL.md` concise; put long examples and edge-case details in
  `references/`.
- After editing skills, check:
  ```bash
  find .agents/skills -name SKILL.md -maxdepth 3 | sort
  python3 .agents/skills/kasio-content-ingest/scripts/extract-docs.py --help
  ```
  and ensure YAML frontmatter has valid `name` (matching folder) and
  `description`.
