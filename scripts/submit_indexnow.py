"""Optional IndexNow helper for submitting canonical public BlinkVaani AI URLs."""

import json
import os
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib import request

ROOT = Path(__file__).resolve().parents[1]
SITEMAP = ROOT / "frontend" / "public" / "sitemap.xml"
CANONICAL_HOST = "www.blinkvaani.in"


def collect_public_urls(sitemap_path: Path = SITEMAP) -> list[str]:
    if not sitemap_path.is_file():
        raise FileNotFoundError(f"Build frontend first so {sitemap_path} exists.")
    tree = ET.fromstring(sitemap_path.read_text(encoding="utf8"))
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    urls = [el.text.strip() for el in tree.findall("s:url/s:loc", ns) if el.text]
    for blocked in ("/login", "/register", "/guest", "/dashboard", "/caregiver", "/admin", "/api"):
        urls = [u for u in urls if blocked not in u]
    return urls


def submit(urls: list[str], key: str, host: str = CANONICAL_HOST) -> int:
    payload = json.dumps(
        {
            "host": host,
            "key": key,
            "keyLocation": f"https://{host}/{key}.txt",
            "urlList": urls,
        }
    ).encode("utf8")
    req = request.Request(
        "https://api.indexnow.org/indexnow",
        data=payload,
        headers={"Content-Type": "application/json; charset=utf-8"},
        method="POST",
    )
    with request.urlopen(req, timeout=15) as resp:
        return int(resp.status)


def main() -> int:
    key = os.getenv("BLINKVAANI_INDEXNOW_KEY", "").strip()
    if not key:
        print("Set BLINKVAANI_INDEXNOW_KEY before submitting to IndexNow.", file=sys.stderr)
        return 1
    urls = collect_public_urls()
    if "--dry-run" in sys.argv:
        print(f"Prepared {len(urls)} public URLs for IndexNow ({CANONICAL_HOST}):")
        for u in urls:
            print(" ", u)
        return 0
    status = submit(urls, key)
    print(f"Submitted {len(urls)} canonical public URLs to IndexNow (HTTP {status}).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
