#!/usr/bin/env python3
"""Portable document extractor for Kasio content ingestion.

Uses only the Python standard library, except PDF extraction which prefers
`pdftotext` and falls back to the optional `pypdf` package.

Usage:
  python3 extract-docs.py SOURCE --out DIR
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import html
import os
import posixpath
import re
import shutil
import subprocess
import sys
import zipfile
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree as ET


def local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def read_text(path: Path) -> str:
    raw = path.read_bytes()
    for enc in ("utf-8-sig", "utf-8", "utf-16"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    else:
        text = raw.decode("utf-8", errors="replace")
    return text.replace("\r\n", "\n").replace("\r", "\n")


def clean_lines(lines: list[str]) -> str:
    out: list[str] = []
    blank = 0
    for line in lines:
        line = line.rstrip()
        if line.strip():
            blank = 0
            out.append(line)
        else:
            blank += 1
            if blank <= 1:
                out.append("")
    while out and not out[-1].strip():
        out.pop()
    return "\n".join(out).strip() + "\n"


def safe_name(name: str) -> str:
    name = posixpath.basename(name)
    name = re.sub(r"[^A-Za-z0-9._-]+", "-", name).strip("-._")
    return name or "media.bin"


def gfm_table(rows: list[list[str]]) -> str:
    if not rows:
        return ""
    width = max(len(r) for r in rows)
    rows = [r + [""] * (width - len(r)) for r in rows]
    def cell(v: str) -> str:
        return v.replace("\\", "\\\\").replace("|", "\\|").replace("\n", "<br>").strip()
    header = rows[0]
    body = rows[1:]
    lines = ["| " + " | ".join(cell(c) for c in header) + " |",
             "| " + " | ".join("---" for _ in header) + " |"]
    for row in body:
        lines.append("| " + " | ".join(cell(c) for c in row) + " |")
    return "\n".join(lines)


# --------------------------------------------------------------------------- #
# DOCX
# --------------------------------------------------------------------------- #

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"


def docx_extract(path: Path, out_dir: Path) -> dict:
    media_dir = out_dir / "media"
    body_lines: list[str] = []
    notes: list[str] = []
    media_count = 0
    media_written: dict[str, str] = {}

    def get_rels(z: zipfile.ZipFile, rels_path: str) -> dict[str, str]:
        if rels_path not in z.namelist():
            return {}
        root = ET.fromstring(z.read(rels_path))
        out: dict[str, str] = {}
        for rel in root:
            if local(rel.tag) == "Relationship":
                out[rel.get("Id", "")] = rel.get("Target", "")
        return out

    def save_media(z: zipfile.ZipFile, zip_path: str) -> str | None:
        nonlocal media_count
        zip_path = posixpath.normpath(zip_path)
        if zip_path not in z.namelist():
            return None
        if zip_path in media_written:
            return media_written[zip_path]
        media_count += 1
        ext = Path(zip_path).suffix.lower() or ".bin"
        name = f"docx-img{media_count:02d}{ext}"
        media_dir.mkdir(parents=True, exist_ok=True)
        (media_dir / name).write_bytes(z.read(zip_path))
        media_written[zip_path] = name
        return name

    def paragraph_text(el: ET.Element, rels: dict[str, str], z: zipfile.ZipFile) -> str:
        parts: list[str] = []
        for node in el.iter():
            tag = local(node.tag)
            if tag == "t" and node.text:
                parts.append(html.unescape(node.text))
            elif tag == "tab":
                parts.append("\t")
            elif tag in ("br", "cr"):
                parts.append("\n")
            elif tag == "blip":
                rid = node.get(f"{{{R}}}embed")
                target = rels.get(rid or "")
                if target:
                    zip_path = posixpath.normpath(posixpath.join("word", target))
                    name = save_media(z, zip_path)
                    if name:
                        parts.append(f"\n![DOCX image](media/{name})\n")
        return "".join(parts)

    def table_rows(tbl: ET.Element, rels: dict[str, str], z: zipfile.ZipFile) -> list[list[str]]:
        rows: list[list[str]] = []
        for tr in tbl.findall(f".//{{{W}}}tr"):
            cells: list[str] = []
            for tc in tr.findall(f"{{{W}}}tc"):
                texts = [paragraph_text(p, rels, z).strip() for p in tc.findall(f".//{{{W}}}p")]
                cells.append("\n".join(t for t in texts if t))
            rows.append(cells)
        return rows

    try:
        z = zipfile.ZipFile(path)
    except zipfile.BadZipFile as e:
        raise RuntimeError(f"DOCX is not a valid zip archive: {e}") from e

    with z:
        if "word/document.xml" not in z.namelist():
            raise RuntimeError("DOCX is missing word/document.xml")
        rels = get_rels(z, "word/_rels/document.xml.rels")
        root = ET.fromstring(z.read("word/document.xml"))
        body = root.find(f"{{{W}}}body")
        if body is None:
            raise RuntimeError("DOCX is missing w:body")
        for child in list(body):
            tag = local(child.tag)
            if tag == "p":
                txt = paragraph_text(child, rels, z).strip()
                if not txt:
                    continue
                style_el = child.find(f".//{{{W}}}pStyle")
                style = (style_el.get(f"{{{W}}}val") if style_el is not None else "") or ""
                if style.lower() in ("title", "subtitle"):
                    body_lines.extend([f"# {txt}", ""])
                    continue
                m = re.match(r"Heading\s*(\d+)", style, re.I)
                if m:
                    level = min(6, max(1, int(m.group(1))))
                    body_lines.extend([f"{'#' * level} {txt}", ""])
                    continue
                is_list = child.find(f".//{{{W}}}numPr") is not None
                body_lines.append(f"- {txt}" if is_list else txt)
                body_lines.append("")
            elif tag == "tbl":
                rows = table_rows(child, rels, z)
                if rows:
                    body_lines.extend([gfm_table(rows), ""])
            else:
                continue

        # Unreferenced media (e.g. in headers) still gets listed.
        for info in z.infolist():
            if info.filename.startswith("word/media/") and info.filename not in media_written:
                name = save_media(z, info.filename)
                if name:
                    notes.append(f"Image not inline in a paragraph: media/{name}")

        for foot in ("word/footnotes.xml", "word/endnotes.xml"):
            if foot in z.namelist():
                try:
                    froot = ET.fromstring(z.read(foot))
                    texts = []
                    for node in froot.iter():
                        if local(node.tag) == "t" and node.text and node.text.strip():
                            texts.append(html.unescape(node.text).strip())
                    if texts:
                        notes.append(f"Notes found in {foot} (not attached to positions): " + " | ".join(texts[:20]))
                except Exception as e:  # noqa: BLE001
                    notes.append(f"Could not read {foot}: {e}")

    if media_count == 0 and media_dir.exists():
        try:
            media_dir.rmdir()
        except OSError:
            pass
    return {
        "text": clean_lines(body_lines),
        "notes": notes,
        "warnings": ["DOCX: headers/footers, comments, and tracked changes are skipped; re-check if these matter."],
        "media": media_count,
        "method": "docx (stdlib zip/xml)",
        "meta": {},
    }


# --------------------------------------------------------------------------- #
# PPTX
# --------------------------------------------------------------------------- #

P = "http://schemas.openxmlformats.org/presentationml/2006/main"
A = "http://schemas.openxmlformats.org/drawingml/2006/main"


def pptx_extract(path: Path, out_dir: Path) -> dict:
    media_dir = out_dir / "media"
    lines: list[str] = []
    warnings: list[str] = []
    notes: list[str] = []
    media_written: dict[str, str] = {}
    media_counter = 0

    try:
        z = zipfile.ZipFile(path)
    except zipfile.BadZipFile as e:
        raise RuntimeError(f"PPTX is not a valid zip archive: {e}") from e

    def get_rels(rels_path: str) -> dict[str, tuple[str, str]]:
        if rels_path not in z.namelist():
            return {}
        root = ET.fromstring(z.read(rels_path))
        out: dict[str, tuple[str, str]] = {}
        for rel in root:
            if local(rel.tag) == "Relationship":
                out[rel.get("Id", "")] = (rel.get("Target", ""), rel.get("Type", ""))
        return out

    def save_media(zip_path: str, slide_no: int | None = None) -> str | None:
        nonlocal media_counter
        zip_path = posixpath.normpath(zip_path)
        if zip_path not in z.namelist():
            return None
        if zip_path in media_written:
            return media_written[zip_path]
        media_counter += 1
        ext = Path(zip_path).suffix.lower() or ".bin"
        prefix = f"s{slide_no:02d}-" if slide_no else ""
        name = f"{prefix}img{media_counter:02d}{ext}"
        media_dir.mkdir(parents=True, exist_ok=True)
        (media_dir / name).write_bytes(z.read(zip_path))
        media_written[zip_path] = name
        return name

    def text_of_nodes(el: ET.Element) -> str:
        parts: list[str] = []
        for node in el.iter():
            if local(node.tag) == "t" and node.text:
                parts.append(html.unescape(node.text))
            elif local(node.tag) == "br":
                parts.append("\n")
        return "".join(parts)

    def paragraph_list(tx_body: ET.Element) -> list[str]:
        out: list[str] = []
        for p in tx_body.findall(f"{{{A}}}p"):
            txt = text_of_nodes(p).strip()
            if not txt:
                continue
            has_bullet = p.find(f"{{{A}}}pPr/{{{A}}}buChar") is not None or p.find(f"{{{A}}}pPr/{{{A}}}buAutoNum") is not None
            if has_bullet:
                txt = "- " + txt.replace("\n", " ")
            out.append(txt)
        return out

    def table_rows(tbl: ET.Element) -> list[list[str]]:
        rows: list[list[str]] = []
        for tr in tbl.findall(f"{{{A}}}tr"):
            cells: list[str] = []
            for tc in tr.findall(f"{{{A}}}tc"):
                tx = tc.find(f"{{{A}}}txBody")
                texts = paragraph_list(tx) if tx is not None else []
                cells.append("\n".join(t for t in texts if t))
            rows.append(cells)
        return rows

    def process_shape(el: ET.Element, slide_rels: dict[str, tuple[str, str]], slide_no: int) -> tuple[list[str], str | None]:
        out: list[str] = []
        title: str | None = None
        tag = local(el.tag)
        if tag == "sp":
            ph = el.find(f".//{{{P}}}nvSpPr/{{{P}}}nvPr/{{{P}}}ph")
            ph_type = ph.get("type", "") if ph is not None else ""
            tx = el.find(f"{{{P}}}txBody")
            paras = paragraph_list(tx) if tx is not None else []
            if ph_type in ("title", "ctrTitle"):
                title = " ".join(paras).strip()
            elif paras:
                out.extend(paras)
                out.append("")
        elif tag == "pic":
            blip = el.find(f".//{{{A}}}blip")
            rid = blip.get(f"{{{R}}}embed") if blip is not None else None
            if rid and rid in slide_rels:
                target, _ = slide_rels[rid]
                zip_path = posixpath.normpath(posixpath.join("ppt/slides", target))
                name = save_media(zip_path, slide_no)
                if name:
                    out.append(f"![Slide {slide_no} image](media/{name})")
                    out.append("")
        elif tag == "graphicFrame":
            tbl = el.find(f".//{{{A}}}tbl")
            if tbl is not None:
                rows = table_rows(tbl)
                if rows:
                    out.extend([gfm_table(rows), ""])
            else:
                out.append("[CHART/SMARTART — needs visual review]")
                out.append("")
                warnings.append(f"Slide {slide_no}: chart/SmartArt values were not extracted.")
        elif tag == "grpSp":
            for sub in list(el):
                sub_lines, sub_title = process_shape(sub, slide_rels, slide_no)
                out.extend(sub_lines)
                if sub_title:
                    title = sub_title
        return out, title

    with z:
        slide_paths: list[str] = []
        pres = "ppt/presentation.xml"
        if pres in z.namelist():
            pres_root = ET.fromstring(z.read(pres))
            pres_rels = get_rels("ppt/_rels/presentation.xml.rels")
            for sld in pres_root.findall(f".//{{{P}}}sldIdLst/{{{P}}}sldId"):
                rid = sld.get(f"{{{R}}}id")
                if not rid or rid not in pres_rels:
                    continue
                target, _ = pres_rels[rid]
                slide_paths.append(posixpath.normpath(posixpath.join("ppt", target)))
        if not slide_paths:
            found = sorted(
                (n for n in z.namelist() if re.match(r"ppt/slides/slide\d+\.xml$", n)),
                key=lambda n: int(re.search(r"(\d+)\.xml$", n).group(1)),
            )
            slide_paths = found

        for idx, slide_path in enumerate(slide_paths, start=1):
            if slide_path not in z.namelist():
                warnings.append(f"Slide {idx}: missing file {slide_path}.")
                continue
            rels_path = posixpath.join(
                posixpath.dirname(slide_path), "_rels", posixpath.basename(slide_path) + ".rels"
            )
            slide_rels = get_rels(rels_path)
            sroot = ET.fromstring(z.read(slide_path))
            hidden = sroot.get("show") == "0"
            lines.append(f"<!-- slide: {idx} -->")
            if hidden:
                lines.append("_[HIDDEN SLIDE]_")
                lines.append("")

            shape_tree = sroot.find(f".//{{{P}}}spTree")
            slide_body: list[str] = []
            slide_title: str | None = None
            if shape_tree is not None:
                for child in list(shape_tree):
                    if local(child.tag) in ("nvGrpSpPr", "grpSpPr"):
                        continue
                    sub_lines, sub_title = process_shape(child, slide_rels, idx)
                    if sub_title:
                        slide_title = sub_title
                    slide_body.extend(sub_lines)
            heading = f"## {idx}. {slide_title}" if slide_title else f"## Slide {idx}"
            lines.extend([heading, ""])
            lines.extend(slide_body)

            # Speaker notes
            for _rid, (target, rel_type) in slide_rels.items():
                if rel_type.endswith("/notesSlide"):
                    notes_path = posixpath.normpath(posixpath.join("ppt/slides", target))
                    if notes_path in z.namelist():
                        nroot = ET.fromstring(z.read(notes_path))
                        note_lines: list[str] = []
                        for sp in nroot.findall(f".//{{{P}}}sp"):
                            tx = sp.find(f"{{{P}}}txBody")
                            if tx is not None:
                                note_lines.extend(paragraph_list(tx))
                        if note_lines and not all(re.fullmatch(r"\d+", x.strip()) for x in note_lines):
                            lines.append("> Speaker notes:")
                            for nl in note_lines:
                                if nl.strip():
                                    lines.append(f"> {nl}")
                            lines.append("")
            lines.append("")

        # Any media not referenced by a slide
        for info in z.infolist():
            if info.filename.startswith("ppt/media/") and info.filename not in media_written:
                name = save_media(info.filename)
                if name:
                    notes.append(f"Media not mapped to a slide: media/{name}")

    if media_counter == 0 and media_dir.exists():
        try:
            media_dir.rmdir()
        except OSError:
            pass
    warnings.append("PPTX: only text/tables/readable images are extracted from XML; animations, numeric charts, and SmartArt need visual review.")
    return {
        "text": clean_lines(lines),
        "warnings": warnings,
        "notes": notes,
        "media": media_counter,
        "method": "pptx (stdlib zip/xml)",
        "meta": {"slides": len(slide_paths)},
    }


# --------------------------------------------------------------------------- #
# PDF
# --------------------------------------------------------------------------- #

def pdf_extract(path: Path, out_dir: Path) -> dict:
    warnings: list[str] = []
    notes: list[str] = []
    pages: list[str] = []
    method = ""
    if shutil.which("pdftotext"):
        proc = subprocess.run(["pdftotext", "-layout", str(path), "-"], capture_output=True)
        if proc.returncode == 0:
            raw = proc.stdout.decode("utf-8", errors="replace")
            pages = raw.split("\f")
            if pages and not pages[-1].strip():
                pages.pop()
            method = "pdftotext -layout"
        else:
            warnings.append("pdftotext failed: " + proc.stderr.decode("utf-8", "replace")[:300])
    if not method:
        try:
            from pypdf import PdfReader  # type: ignore
        except Exception:  # noqa: BLE001
            try:
                from PyPDF2 import PdfReader  # type: ignore
            except Exception:  # noqa: BLE001
                raise RuntimeError(
                    "No pdftotext or pypdf available. Install poppler-utils (pdftotext) or the "
                    "Python pypdf package, or extract PDF pages using agent vision."
                )
        reader = PdfReader(str(path))
        pages = [(p.extract_text() or "") for p in reader.pages]
        method = "pypdf"

    pages = [p.rstrip() for p in pages]
    text_len = sum(len(re.sub(r"\s+", "", p)) for p in pages)
    partial = text_len < 40
    if partial:
        warnings.append(
            "PDF has almost no text layer (likely a scan). OCR/vision is required: "
            "pdftoppm -r 180 -png <file> pages/page then tesseract ... -l vie+eng."
        )
    out: list[str] = []
    for i, page in enumerate(pages, start=1):
        out.append(f"<!-- page: {i} -->")
        out.append(page.strip())
        out.append("")
    return {
        "text": clean_lines(out),
        "warnings": warnings,
        "notes": notes,
        "media": 0,
        "method": method,
        "meta": {"pages": len(pages)},
        "partial": partial,
    }


# --------------------------------------------------------------------------- #
# Markdown / text / HTML / EPUB
# --------------------------------------------------------------------------- #

class SimpleHtmlExtractor(HTMLParser):
    SKIP = {"script", "style", "noscript", "svg", "nav", "header", "footer", "aside", "form", "template"}
    BLOCK = {"p", "div", "section", "article", "main", "blockquote"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.out: list[str] = []
        self.skip_depth = 0
        self.in_pre = False
        self.in_heading = 0
        self.buf: list[str] = []

    def flush(self) -> None:
        txt = re.sub(r"[ \t]+", " ", "".join(self.buf)).strip()
        if txt:
            self.out.append(txt)
        self.buf = []

    def newline(self, n: int = 1) -> None:
        self.flush()
        while len(self.out) >= 2 and not self.out[-1].strip():
            self.out.pop()
        self.out.append("\n" * n)

    def handle_starttag(self, tag: str, attrs) -> None:
        tag = tag.lower()
        if tag in self.SKIP:
            self.skip_depth += 1
            return
        if self.skip_depth:
            return
        if tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            self.newline(2)
            self.flush()
            self.in_heading = int(tag[1])
            self.buf.append("#" * self.in_heading + " ")
        elif tag == "br":
            if self.in_pre:
                self.buf.append("\n")
            else:
                self.flush()
                self.out.append("\n")
        elif tag == "pre":
            self.newline(2)
            self.flush()
            self.out.append("```\n")
            self.in_pre = True
        elif tag == "li":
            self.newline(1)
            self.flush()
            self.out.append("- ")
        elif tag in self.BLOCK:
            self.newline(2)
        elif tag == "img":
            alt = dict(attrs).get("alt") or "image"
            self.flush()
            self.out.append(f"\n![{html.escape(alt)}](image)\n")

    def handle_endtag(self, tag: str) -> None:
        tag = tag.lower()
        if tag in self.SKIP:
            if self.skip_depth:
                self.skip_depth -= 1
            return
        if self.skip_depth:
            return
        if tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            self.newline(2)
            self.in_heading = 0
        elif tag == "pre":
            self.flush()
            self.out.append("\n```\n")
            self.in_pre = False
        elif tag in ("li",):
            self.newline(1)
        elif tag in self.BLOCK:
            self.newline(2)

    def handle_data(self, data: str) -> None:
        if self.skip_depth:
            return
        if self.in_pre:
            self.buf.append(data)
        else:
            self.buf.append(re.sub(r"\s+", " ", data))

    def text(self) -> str:
        self.flush()
        raw = "".join(self.out)
        raw = re.sub(r"\n{3,}", "\n\n", raw)
        return raw.strip() + "\n"


def html_extract_text(raw: str) -> str:
    parser = SimpleHtmlExtractor()
    parser.feed(raw)
    return parser.text()


def epub_extract(path: Path, out_dir: Path) -> dict:
    warnings: list[str] = []
    chapters: list[str] = []
    try:
        z = zipfile.ZipFile(path)
    except zipfile.BadZipFile as e:
        raise RuntimeError(f"EPUB is not a valid zip archive: {e}") from e
    with z:
        container = "META-INF/container.xml"
        opf_path = None
        if container in z.namelist():
            croot = ET.fromstring(z.read(container))
            for el in croot.iter():
                if local(el.tag) == "rootfile":
                    opf_path = el.get("full-path")
                    break
        if not opf_path:
            raise RuntimeError("EPUB is missing rootfile in META-INF/container.xml")
        base = posixpath.dirname(opf_path)
        opf = ET.fromstring(z.read(opf_path))
        manifest: dict[str, str] = {}
        for item in opf.iter():
            if local(item.tag) == "item":
                manifest[item.get("id", "")] = item.get("href", "")
        spine_ids = [el.get("idref", "") for el in opf.iter() if local(el.tag) == "itemref"]
        for idx, sid in enumerate(spine_ids, start=1):
            href = manifest.get(sid)
            if not href:
                continue
            zip_path = posixpath.normpath(posixpath.join(base, href))
            if zip_path not in z.namelist():
                continue
            raw = z.read(zip_path).decode("utf-8", errors="replace")
            txt = html_extract_text(raw)
            if txt.strip():
                chapters.append(f"<!-- chapter: {idx} — {zip_path} -->\n\n{txt}")
        if not chapters:
            warnings.append("EPUB: no chapters could be read from the spine.")
    return {
        "text": clean_lines("\n".join(chapters).splitlines()),
        "warnings": warnings + ["EPUB: images/media were not extracted; add them if figures matter."],
        "notes": [],
        "media": 0,
        "method": "epub (stdlib zip/xml + html text)",
        "meta": {},
        "partial": not chapters,
    }


# --------------------------------------------------------------------------- #
# Main
# --------------------------------------------------------------------------- #

def write_outputs(
    source: Path,
    out_dir: Path,
    origin: str,
    data: dict,
    sha: str,
    error: str | None = None,
) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    now = dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()
    kind = source.suffix.lower().lstrip(".") or "unknown"
    meta = data.get("meta", {}) if data else {}
    warnings = list(data.get("warnings", [])) if data else []
    notes = list(data.get("notes", [])) if data else []
    text = data.get("text", "") if data else ""
    if error:
        warnings.insert(0, f"EXTRACTION ERROR: {error}")
        text = f"<!-- extraction failed: {error} -->\n"
    header = (
        "<!-- kasio-source\n"
        f"source: {source.name}\n"
        f"origin: {origin}\n"
        f"sha256: {sha}\n"
        f"extracted_at: {now}\n"
        "-->\n\n"
    )
    (out_dir / "extracted.md").write_text(header + text.lstrip(), encoding="utf-8")
    note_lines = [
        f"# Extraction notes — {source.name}",
        "",
        f"- Source: {origin}",
        f"- Type: {kind}",
        f"- Status: {'failed' if error else ('partial' if data.get('partial') else 'ok')}",
        f"- Method: {data.get('method', 'unsupported') if data else 'failed'}",
        f"- SHA-256: {sha}",
    ]
    if meta:
        for k, v in meta.items():
            note_lines.append(f"- {k}: {v}")
    if "media" in (data or {}):
        note_lines.append(f"- Media extracted: {data.get('media', 0)}")
    note_lines += ["", "## Warnings & needs review", ""]
    if warnings:
        note_lines += [f"- {w}" for w in warnings]
    else:
        note_lines.append("- No automated warnings; still review layout and formulas.")
    if notes:
        note_lines += ["", "## Extraction notes", ""] + [f"- {n}" for n in notes]
    (out_dir / "extraction-notes.md").write_text("\n".join(note_lines) + "\n", encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser(description="Kasio source extractor")
    ap.add_argument("source", help="Source file path")
    ap.add_argument("--out", required=True, help="Output directory (extracted.md, extraction-notes.md, media/)")
    args = ap.parse_args()
    source = Path(args.source)
    out_dir = Path(args.out)
    if not source.exists() or not source.is_file():
        print(f"File not found: {source}", file=sys.stderr)
        return 2
    origin = str(source.resolve())
    sha = sha256_file(source)
    ext = source.suffix.lower()
    try:
        if ext == ".pptx":
            data = pptx_extract(source, out_dir)
        elif ext == ".docx":
            data = docx_extract(source, out_dir)
        elif ext == ".pdf":
            data = pdf_extract(source, out_dir)
        elif ext == ".epub":
            data = epub_extract(source, out_dir)
        elif ext in (".md", ".markdown", ".txt"):
            text = read_text(source).replace("\ufeff", "").replace("\r\n", "\n").replace("\r", "\n")
            data = {
                "text": clean_lines(text.splitlines()),
                "warnings": [],
                "notes": [],
                "media": 0,
                "method": "plain text normalize" if ext == ".txt" else "markdown normalize",
                "meta": {},
            }
        elif ext in (".html", ".htm"):
            raw = read_text(source)
            data = {
                "text": clean_lines(html_extract_text(raw).splitlines()),
                "warnings": ["HTML: the basic extractor only captures headings/paragraphs/lists/pre; complex tables/links/images need manual review."],
                "notes": [],
                "media": 0,
                "method": "html stdlib parser",
                "meta": {},
            }
        else:
            raise RuntimeError(f"Unsupported format: {ext or '(no extension)'}")
    except Exception as e:  # noqa: BLE001
        write_outputs(source, out_dir, origin, {}, sha, error=str(e))
        print(f"Extraction failed: {e}. Xem {out_dir / 'extraction-notes.md'}", file=sys.stderr)
        return 2

    write_outputs(source, out_dir, origin, data, sha)
    meta = data.get("meta", {})
    m = data.get("method", "unknown")
    warn = len(data.get("warnings", []))
    extra = " ".join(f"{k}={v}" for k, v in meta.items())
    print(f"Extracted {source.name} -> {out_dir}/extracted.md [{m}{(' ' + extra) if extra else ''}; warnings={warn}; media={data.get('media', 0)}]")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
