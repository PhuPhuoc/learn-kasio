---
name: kasio-content-ingest
description: >-
  Extract and normalize source material (PDF, PPTX, DOCX, EPUB, HTML/web pages,
  or non-standard Markdown collections) into working Markdown with provenance,
  page/slide markers, media files, and quality notes. Use before outlining or
  writing a Kasio content package, or whenever raw documents must be converted
  into a clean working corpus.
---

# Kasio Content Ingest

Stage 1 of `kasio-content-pipeline`. This stage **only extracts and normalizes
sources**. Do not write finished lessons or `content.md` yet.

## Prerequisites

- Repo root contains `docs/CONTENT_SPEC.md` and `scripts/validate-content.ts`.
- Read `.agents/skills/kasio-content-ingest/references/extraction-playbook.md`
  when you need fallback commands, OCR guidance, table/formula handling, or
  messy-Markdown cleanup rules.
- Know the input sources and the tentative topic slug. If no slug was given,
  derive one from the title/document name and note it in the manifest so the
  outline stage can confirm it.

## Default input inbox (`sources/<slug>/`)

Raw materials for a topic are normally dropped into **`sources/<slug>/`** at the
repo root (one subfolder per topic). When invoked without explicit paths:

- Look in `sources/` for topic folders (ignore `sources/README.md`). If the user
  named a topic/slug, use `sources/<slug>/`; if there is exactly one candidate
  folder, use it and derive a valid slug from its name, noting any change.
- Read files **recursively** inside that folder; skip hidden OS/editor junk
  (`.DS_Store`, `Thumbs.db`, `~$*`, dotfiles).
- If `SOURCES.md` exists in the folder, use it as the preferred reading order
  and notes; otherwise sort files naturally by path/name (numbered prefixes
  first). If `urls.txt` exists, treat each non-empty line as a source URL (fetch
  only when network tools are permitted/available).
- Keep the raw folder and filenames immutable. Record each file's original path
  as `origin` in `extracted.md`/manifest. Never write outputs back into
  `sources/`.
- If the user provides explicit paths outside `sources/`, use those instead and
  still put working artifacts under `.kasio-work/<slug>/`.

## Output contract

For each `<slug>`:

```text
.kasio-work/<slug>/
  source-manifest.md
  sources/
    <nn>-<source-slug>/
      extracted.md
      extraction-notes.md
      media/                 # only when the source contains images
```

- `<nn>` is a two-digit order number matching the user's source order (`01`,
  `02`, ...).
- `<source-slug>` is an ASCII lowercase slug using letters, digits, and hyphens.
- `extracted.md` keeps the **source language** (no translation yet), includes
  clear page/slide boundaries (`<!-- page: 3 -->` or `<!-- slide: 3 -->`), and
  references images with relative `media/...` paths.
- `extraction-notes.md` records the extraction method, page/slide count,
  warnings, uncertain regions, and anything not extracted.
- `source-manifest.md` lists **every** supplied source, its status, and output
  location.

## Workflow

1. **Inventory sources**: identify file type/URL, page or slide count, whether
   a text layer exists, metadata (title/author/date/URL), and duplicate
   versions. Record the original absolute path or URL. Never modify or delete
   the user's source files.
2. **Choose extraction method**:
   - Prefer the agent's native document reader when available, including vision
     for PDFs, slides, and figures.
   - If shell access is available, run the bundled standard-library helper:
     ```bash
     python3 .agents/skills/kasio-content-ingest/scripts/extract-docs.py <source> --out .kasio-work/<slug>/sources/<nn>-<source-slug>
     ```
     It handles text-layer PDFs (via `pdftotext`/`pypdf`), PPTX, DOCX, EPUB,
     HTML, and TXT/MD; it extracts media to `media/` and writes
     `extraction-notes.md`.
   - If tools are missing, use the playbook fallbacks (`pdftotext`, `pdftoppm` +
     `tesseract`, native vision). Do not install global packages without
     permission; report the blocker if extraction is impossible.
3. **Extract faithfully**: preserve headings and hierarchy, paragraphs, lists,
   tables (convert to GFM tables when feasible), code blocks with language
   hints when clear, formulas as LaTeX `$...$` / `$$...$$`, figure captions,
   and slide speaker notes. Do not summarize on behalf of the source during
   ingest.
4. **Images and diagrams**: save images under `media/` with stable names
   (`s03-img02.png`, `p12-img01.png`) and place
   `![Description](media/<name>)` near the corresponding position when
   determinable. If an image or formula cannot be read, keep a placeholder
   `[NEEDS VISUAL REVIEW: ...]` in `extracted.md` and explain it in the notes.
   For vector diagrams/SmartArt/charts, record visible labels; never invent
   chart values.
5. **Messy Markdown collections**: treat them as raw sources, not trusted
   content packages. Normalize encoding/BOM/CRLF; strip navigation, ads, and
   cookie boilerplate; repair obvious heading-level skips and broken line wraps;
   preserve every fact, number, formula, code snippet, and proper name. Record
   structural changes in the notes. Never drop duplicates that differ in
   meaning; if sources conflict, keep both and flag them for outline/write.
6. **Web sources**: fetch only the requested pages (do not crawl broadly unless
   asked); strip menus/footers/banners; retain canonical URL and access date;
   respect robots and licensing; do not copy full copyrighted pages into
   published content.
7. **Finalize manifest**: update
   `.kasio-work/<slug>/source-manifest.md` with the raw input folder (e.g.
   `sources/<slug>/`) and a table of source ID / file or URL / type / language /
   pages or slides / method / status (`ok`, `partial`, `failed`) / output /
   warnings. Add a **Missing or needs-review items** section.

## Exit checks

- [ ] Every supplied source (and every file found under the inbox folder)
      appears in the manifest; none are omitted.
- [ ] Each successful source has readable `extracted.md`, page/slide markers
      where applicable, and `extraction-notes.md`; referenced `media/` files
      exist.
- [ ] No fabricated content, no premature translation, no raw binaries embedded
      in Markdown.
- [ ] Unreadable parts (blurry scans, unclear formulas, missing figures, broken
      files) are explicitly flagged instead of silently dropped.
- [ ] Do not create or edit `topics/<slug>/` during this stage, and do not
      modify/delete `sources/<slug>/`, unless the user explicitly requested
      extraction into a custom destination.

Hand off to `kasio-content-outline` (or report to the user if stopping here):
summarize source count, page/slide counts, key warnings, and manifest path.
