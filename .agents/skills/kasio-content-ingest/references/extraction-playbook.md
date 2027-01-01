# Extraction playbook

Reference for `kasio-content-ingest`. The goal is a faithful, reviewable
extraction — not a rewrite.

## 0. Default input inbox (`sources/<slug>/`)

- Raw files for a topic normally live under `sources/<slug>/` at the repo root;
  each subfolder is one topic. Ignore `sources/README.md`.
- Recursively list files; skip hidden files, `.DS_Store`, `Thumbs.db`, `~$*`.
- Reading order: use `SOURCES.md` if present; otherwise natural sort by relative
  path (numbered prefixes first). `urls.txt` may list source URLs (one per
  line).
- Keep originals untouched; write extracts only under `.kasio-work/<slug>/`.
- If multiple topic folders exist and the user did not specify one, ask which
  topic to process rather than processing all of them.

## 1. `extracted.md` format

File header:

```markdown
<!-- kasio-source
source: 01-document-name.pdf
origin: /absolute/path/to/original.pdf
sha256: <hash>
extracted_at: 2026-01-01T00:00:00Z
-->
```

- Start each page/slide with an HTML marker:
  - PDF: `<!-- page: 1 -->`
  - PPTX: `<!-- slide: 1 -->`
  - DOCX: `<!-- block: ... -->` or just headings (not mandatory)
- Keep the source language.
- Use `##`/`###` headings following the document hierarchy (`#` is acceptable
  for the document title/major part in working extracts; the write stage will
  normalize).
- Do not mix agent commentary into the source body; put notes in
  `extraction-notes.md` or use a marker `[NEEDS VISUAL REVIEW: ...]` exactly
  where content could not be read.

## 2. `extraction-notes.md`

```markdown
# Extraction notes — <source name>

- Source: <original path or URL>
- Type: pdf | pptx | docx | epub | html | markdown | other
- Pages/slides: <count if known>
- Language: ...
- Method: native read | extract-docs.py | pdftotext | OCR | vision | other
- SHA-256: ...
- Status: ok | partial | failed

## Extracted scope
- ...

## Warnings & needs review
- Page/slide X: formula is blurry; verify media/...
- ...

## Media
- media/p03-img01.png — figure ... (page 3)
- ...
```

## 3. Reference commands

Use only tools already available; check `command -v <tool>` first. Do not
install global packages without permission.

### Bundled helper

```bash
python3 .agents/skills/kasio-content-ingest/scripts/extract-docs.py \
  sources/<slug>/<source-file> \
  --out .kasio-work/<slug>/sources/<nn>-<source-slug>
```

The helper uses Python stdlib for PPTX/DOCX/EPUB/HTML/MD/TXT. For PDF it uses
`pdftotext` when available, then falls back to Python `pypdf`; otherwise it
reports an error.

### PDF with text layer

```bash
pdfinfo input.pdf | head -20
pdftotext -layout input.pdf -
```

- Split pages on form-feed `\f` and insert `<!-- page: N -->`.
- Keep `-layout` to preserve tables/columns. If tables are garbled, flag them
  and rebuild them in the write stage after checking page images if available.

### Scanned or low-quality PDF

1. Try text extraction first; if output is empty or very short, treat it as a
   scan/image PDF.
2. Render pages (around 150–200 DPI) and OCR with `tesseract` if available:
   ```bash
   pdftoppm -r 180 -png input.pdf .kasio-work/<slug>/pages/page
   tesseract .kasio-work/<slug>/pages/page-01.png stdout -l vie+eng
   ```
3. If the agent has vision, read page images directly, transcribe content, and
   note which pages used vision. Never guess blurry formula symbols; mark them
   for review.
4. If neither OCR nor vision is available, mark the source `failed`/`partial` in
   the manifest and tell the user a clearer text copy or images are needed.

### PPTX

- Prefer the helper or native reading; follow the real slide order from
  `presentation.xml` (do not sort by filename).
- Extract titles, bullets, tables, figure captions, speaker notes
  (`notesSlides`), and text in shapes. Flag charts/SmartArt/images that need
  visual review.
- Extract images from `ppt/media/` as `sNN-imgMM.*`; if an image cannot be
  mapped to a slide, list it in the notes.

### DOCX / EPUB / HTML

- DOCX: preserve Heading 1–6, paragraphs, tables, lists, and captions; extract
  images from `word/media/`; note any tracked changes/comments/footnotes not yet
  extracted.
- EPUB: read in spine/chapter order; convert XHTML to Markdown; keep chapter
  headings.
- HTML/web: keep main content only; strip nav/footer/aside/cookie/ads/script/
  style; preserve tables, code blocks, and formulas; record canonical URL and
  access time.

## 4. Tables, formulas, code

- **Tables**: prefer GFM tables. For multi-line cells use `<br>` or split the
  table; keep headers explicit. For very complex tables, keep a list/`<pre>`
  representation and flag it so the write stage can rebuild it after checking
  the source image.
- **Formulas**: convert to LaTeX inline `$...$` or block `$$...$$`. Never guess
  ambiguous symbols; write `[FORMULA NEEDS REVIEW — page X: ...]` and preserve
  the original image under `media/`.
- **Code**: keep fenced code blocks with a language when identifiable
  (`python`, `bash`, `yaml`, `json`, `ts`, `sql`, ...). Do not fix code logic in
  ingest; if PDF line wrapping broke code, note it for the write stage.

## 5. Messy Markdown collections

- Inventory each file's encoding, legacy frontmatter, heading levels, and
  duplicate passages.
- Normalize: remove BOM/CRLF; decode HTML entities; repair obvious heading
  skips; rejoin broken line wraps; split overly long paragraphs; remove repeated
  nav/breadcrumb/footer text; repair broken code fences.
- Preserve every fact, number, formula, proper name, and URL. Do not "clean up"
  meaning away. When two files conflict, keep both with source markers and note
  the conflict.
- If files already represent separate lessons/chapters, keep
  `<!-- original: <path> -->` markers so the outline stage does not merge or
  split them incorrectly.

## 6. Final ingest checklist

- [ ] Manifest lists every source with status, method, and output path.
- [ ] `extracted.md` is readable UTF-8 and has page/slide markers where relevant.
- [ ] Referenced images exist under `media/`; unreadable images are flagged.
- [ ] Uncertain formulas/tables/code are marked, not guessed.
- [ ] `extraction-notes.md` states limitations and items needing human/agent
      review.
