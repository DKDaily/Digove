#!/usr/bin/env python3
"""Fail if any page under site/ points at a local file that does not exist.

Checks href, src and data-tool-src in every .html file. External URLs,
anchors, mailto: and javascript: links are skipped. Paths starting with "/"
resolve from the site root, the same way Cloudflare Pages serves them.
"""
import pathlib
import re
import sys
from urllib.parse import unquote, urlsplit

ROOT = pathlib.Path(__file__).resolve().parent.parent / "site"
ATTR = re.compile(r'(?:href|src|data-tool-src)\s*=\s*["\']([^"\']+)["\']', re.I)
SKIP = ("http://", "https://", "//", "#", "mailto:", "javascript:", "data:", "about:", "tel:")


def target_exists(page: pathlib.Path, link: str) -> bool:
    path = unquote(urlsplit(link).path)
    if not path:
        return True
    base = ROOT if path.startswith("/") else page.parent
    target = (base / path.lstrip("/")).resolve()
    if target.is_dir():
        target = target / "index.html"
    # Cloudflare serves /jobs from jobs.html
    return target.exists() or (base / (path.strip("/") + ".html")).exists()


def main() -> int:
    broken = []
    pages = sorted(ROOT.rglob("*.html"))
    for page in pages:
        text = page.read_text(encoding="utf-8", errors="replace")
        for link in ATTR.findall(text):
            if link.lower().startswith(SKIP) or "${" in link:
                continue
            if not target_exists(page, link):
                broken.append(f"{page.relative_to(ROOT)}: {link}")
    for line in broken:
        print(f"BROKEN  {line}")
    print(f"Checked {len(pages)} pages, {len(broken)} broken local links.")
    return 1 if broken else 0


if __name__ == "__main__":
    sys.exit(main())
