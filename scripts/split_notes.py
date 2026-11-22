"""Cut each compiled note into one PDF per chapter, for the website.

For every public/notes/build/<name>.pdf this reads the PDF's bookmarks and treats
the top-level entries as chapters (\\chapter in a book or report, \\section in an
article). It writes

  public/notes/build/<name>/<chapter-slug>.pdf   one file per chapter
  public/notes/build/<name>.json                 chapter list the website reads

Run it after scripts/build-notes.mjs (`npm run notes` does both).
Needs: pip install pypdf
"""
from __future__ import annotations

import json
import re
import shutil
import sys
import unicodedata
from pathlib import Path

from pypdf import PdfReader, PdfWriter

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "public" / "notes" / "build"

# Bookmarks that are not chapters.
SKIP_TITLES = {"contents", "table of contents", "references", "bibliography", "index"}


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    text = re.sub(r"[^a-zA-Z0-9]+", "-", text.lower()).strip("-")
    return text[:60].rstrip("-") or "chapter"


def clean_title(title: str) -> str:
    """'Lecture 2 : Motion Based Sampling' stays readable; strip stray TeX and spaces."""
    title = re.sub(r"\s+", " ", title).strip()
    return title.replace(" :", ":")


def chapters_of(reader: PdfReader) -> list[dict]:
    entries = []
    for item in reader.outline:
        if isinstance(item, list):  # nested sub-bookmarks: belong to the previous chapter
            continue
        try:
            page = reader.get_destination_page_number(item)
        except Exception:
            continue
        title = clean_title(str(item.title))
        if title.lower() in SKIP_TITLES:
            continue
        entries.append({"title": title, "start": page})
    entries.sort(key=lambda e: e["start"])

    total = len(reader.pages)
    used: set[str] = set()
    out = []
    page_text: dict[int, str] = {}

    def text(p: int) -> str:
        if p not in page_text:
            page_text[p] = re.sub(r"\s+", " ", reader.pages[p].extract_text() or "")
        return page_text[p]

    def is_empty(i: int) -> bool:
        """A heading with nothing under it yet."""
        start = entries[i]["start"]
        t = text(start)
        a = t.find(entries[i]["title"])
        if a < 0:
            return False
        rest = t[a + len(entries[i]["title"]):]
        if i + 1 < len(entries) and entries[i + 1]["start"] == start:
            b = rest.find(entries[i + 1]["title"])
            rest = rest[:b] if b >= 0 else rest
        elif i + 1 < len(entries) and entries[i + 1]["start"] > start + 1:
            return False  # spans several pages: definitely has content
        return len(re.sub(r"[\d.\s]", "", rest)) < 3

    for i, e in enumerate(entries):
        nxt = entries[i + 1]["start"] if i + 1 < len(entries) else total
        end = max(e["start"], nxt - 1) if nxt > e["start"] else e["start"]
        # A chapter that starts on the same page as the next one shares that page.
        slug = base = slugify(re.sub(r"^\d+(\.\d+)*\s*", "", e["title"]))
        n = 2
        while slug in used:
            slug, n = f"{base}-{n}", n + 1
        used.add(slug)
        out.append({
            "empty": is_empty(i),
            "number": i + 1,
            "title": re.sub(r"^\d+(\.\d+)*\s+", "", e["title"]),
            "slug": slug,
            "startPage": e["start"] + 1,  # 1-based, as shown in a PDF viewer
            "endPage": end + 1,
            "pages": end - e["start"] + 1,
        })
    return out


def split(pdf: Path) -> None:
    name = pdf.stem
    meta_path = BUILD / f"{name}.json"
    if meta_path.exists() and meta_path.stat().st_mtime > pdf.stat().st_mtime and "--all" not in sys.argv:
        print(f"✓ {name} (chapters unchanged)")
        return

    reader = PdfReader(str(pdf))
    chapters = chapters_of(reader)
    out_dir = BUILD / name
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True)

    for ch in chapters:
        if ch["empty"]:
            continue
        writer = PdfWriter()
        for p in range(ch["startPage"] - 1, ch["endPage"]):
            writer.add_page(reader.pages[p])
        writer.add_metadata({"/Title": ch["title"]})
        with open(out_dir / f"{ch['slug']}.pdf", "wb") as f:
            writer.write(f)

    meta = {"pages": len(reader.pages), "chapters": chapters}
    meta_path.write_text(json.dumps(meta, indent=2, ensure_ascii=False))
    if chapters:
        empty = sum(c["empty"] for c in chapters)
        print(f"✓ {name}: {len(chapters)} chapters" + (f" ({empty} not written yet)" if empty else ""))
    else:
        print(f"! {name}: no bookmarks found, so the website will show it as one document")


def main() -> None:
    if not BUILD.exists():
        print("Nothing to split yet: run `node scripts/build-notes.mjs` first.")
        return
    for pdf in sorted(BUILD.glob("*.pdf")):
        split(pdf)


if __name__ == "__main__":
    main()
