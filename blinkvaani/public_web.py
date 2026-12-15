"""Public website pages, dynamic SEO metadata, sitemap.xml, robots.txt, and 404 handling."""

import html
import json
import os
from dataclasses import dataclass
from urllib.parse import urlsplit

from fastapi import APIRouter, Response
from fastapi.responses import HTMLResponse, PlainTextResponse

from . import storage

router = APIRouter(tags=["Public website & SEO"])
DEFAULT_SITE_URL = "https://www.blinkvaani.in"
MANIFEST_PATH = storage.ROOT / "blinkvaani" / "seo_routes.json"
SOCIAL_IMAGE_PATH = "/og-image.png"
SOCIAL_IMAGE_ALT = (
    "BlinkVaani AI – Your Eyes. Your Voice. "
    "AI-Powered Assistive Communication on www.blinkvaani.in"
)


@dataclass(frozen=True)
class PageMeta:
    path: str
    title: str
    description: str
    heading: str
    summary: str
    changefreq: str = "monthly"
    priority: str = "0.8"
    indexable: bool = True
    og_type: str = "website"
    lastmod: str = ""
    breadcrumb_label: str = ""
    structured_data_default: tuple[dict, ...] = ()
    article: dict | None = None


def _load_manifest() -> dict:
    if MANIFEST_PATH.is_file():
        return json.loads(MANIFEST_PATH.read_text(encoding="utf8"))
    return {"pages": [], "articles": [], "faq_items": []}


_MANIFEST = _load_manifest()

ALL_PAGES: tuple[PageMeta, ...] = tuple(
    PageMeta(
        path=p["path"],
        title=p["title"],
        description=p["description"],
        heading=p["heading"],
        summary=p["summary"],
        changefreq=p.get("changefreq", "monthly"),
        priority=p.get("priority", "0.8"),
        indexable=bool(p.get("indexable", True)),
        og_type=p.get("ogType", "website"),
        lastmod=p.get("lastmod", ""),
        breadcrumb_label=p.get("breadcrumbLabel", ""),
        structured_data_default=tuple(p.get("structured_data_default", [])),
        article=p.get("article"),
    )
    for p in _MANIFEST.get("pages", [])
)

PUBLIC_PAGES: tuple[PageMeta, ...] = tuple(p for p in ALL_PAGES if p.indexable)
NONINDEXED_SPA_PAGES: tuple[PageMeta, ...] = tuple(p for p in ALL_PAGES if not p.indexable)
ROUTES_BY_PATH = {page.path: page for page in ALL_PAGES}


def site_url() -> str:
    raw = (
        os.getenv("BLINKVAANI_SITE_URL")
        or os.getenv("RENDER_EXTERNAL_URL")
        or DEFAULT_SITE_URL
    ).strip().rstrip("/")
    parsed = urlsplit(raw)
    if parsed.scheme in ("http", "https") and parsed.netloc:
        return f"{parsed.scheme}://{parsed.netloc}{parsed.path}".rstrip("/")
    return DEFAULT_SITE_URL


def configured_hosts() -> set[str]:
    hosts = set()
    for var in ("BLINKVAANI_HOST", "RENDER_EXTERNAL_HOSTNAME", "KOYEB_PUBLIC_DOMAIN", "SPACE_HOST"):
        raw = os.getenv(var, "")
        hosts.update(item.strip().lower() for item in raw.split(",") if item.strip())
    if not os.getenv("BLINKVAANI_HOST"):
        hosts.add("localhost")
    return hosts


def asset_availability() -> dict[str, bool]:
    assets = storage.ROOT / "assets"
    team = assets / "team"

    def exists_any(*candidates) -> bool:
        return any(path.is_file() and not path.is_symlink() for path in candidates)

    return {
        "bhagyashree": exists_any(team / "bengare-bhagyashree.webp", team / "bhagyashree.webp"),
        "bhumika": exists_any(team / "chavan-bhumika.webp", team / "bhumika.webp"),
        "trupti": exists_any(team / "jadhav-trupti.webp", team / "trupti.webp"),
        "guide": exists_any(team / "professor-dhumal.webp", team / "project-guide.webp"),
        "collegeLogo": exists_any(assets / "college-logo.webp"),
    }


def _rewrite_origin(value, base_url: str):
    if base_url == DEFAULT_SITE_URL:
        return value
    raw = json.dumps(value, ensure_ascii=False)
    return json.loads(raw.replace(DEFAULT_SITE_URL, base_url))


def structured_data(base_url: str, page: PageMeta) -> list[dict]:
    if not page.indexable:
        return []
    return _rewrite_origin(list(page.structured_data_default), base_url)


def _render_semantic_body(page: PageMeta) -> str:
    esc = lambda v: html.escape(v, quote=True)
    nav_links = " · ".join(
        f'<a href="{esc(p.path)}">{esc(p.breadcrumb_label or p.heading)}</a>'
        for p in PUBLIC_PAGES
        if not p.article and p.path != "/privacy"
    )
    extra = ""
    if page.path == "/":
        articles = _MANIFEST.get("articles", [])
        guide_links = "".join(
            f'<li><a href="{esc(a["path"])}">{esc(a["title"])}</a> — {esc(a["summary"])}</li>'
            for a in articles
        )
        extra = (
            "<section><h2>How BlinkVaani Works</h2><p>Blink deliberately using webcam Eye Aspect Ratio detection "
            "to compose ITU Morse text and spoken English, Hindi, or Marathi voice.</p></section>"
            f"<section><h2>Educational Guides &amp; Machine Learning</h2><ul>{guide_links}</ul></section>"
            '<section><a href="/login">Let\'s Start</a> · <a href="/guest">Try as Guest</a> · <a href="/faq">FAQ</a></section>'
        )
    elif page.article:
        sec_html = "".join(
            f"<section><h2>{esc(sec['heading'])}</h2>"
            + "".join(f"<p>{esc(para)}</p>" for para in sec["paragraphs"])
            + "</section>"
            for sec in page.article.get("sections", [])
        )
        extra = f"{sec_html}<p>Author: {esc(page.article['author'])} · Updated {esc(page.article['updatedAt'])}</p>"
    elif page.path == "/resources":
        articles = _MANIFEST.get("articles", [])
        extra = "<ul>" + "".join(
            f'<li><a href="{esc(a["path"])}">{esc(a["title"])}</a> — {esc(a["summary"])}</li>'
            for a in articles
        ) + "</ul>"
    elif page.path == "/faq":
        extra = "".join(
            f"<section><h2>{esc(item['question'])}</h2><p>{esc(item['answer'])}</p></section>"
            for item in _MANIFEST.get("faq_items", [])
        )

    return (
        '<div class="site"><header class="pub-header"><div class="pub-nav-inner">'
        '<a href="/" class="pub-logo"><span>BlinkVaani</span> <em>AI</em></a>'
        f'<nav aria-label="Primary">{nav_links}</nav>'
        "</div></header>"
        '<main id="main-content" class="pub-main">'
        f"<h1>{esc(page.heading)}</h1><p>{esc(page.summary)}</p>{extra}"
        "</main>"
        '<footer class="pub-footer"><p>BlinkVaani AI · Your Eyes. Your Voice. · '
        'Sharadchandra Pawar College of Engineering and Technology, SPPU (2026–2027) · '
        '<a href="/privacy">Privacy &amp; Terms</a></p></footer></div>'
    )


def render_page_html(page: PageMeta) -> str:
    base_url = site_url()
    canonical = base_url + (page.path if page.path != "/" else "/")
    esc = lambda value: html.escape(value, quote=True)
    robots = "index, follow" if page.indexable else "noindex, nofollow"
    og_image = f"{base_url}{SOCIAL_IMAGE_PATH}"
    ld_blocks = ""
    if page.indexable:
        for item in structured_data(base_url, page):
            payload = json.dumps(item, ensure_ascii=False).replace("<", "\\u003c")
            ld_blocks += f'    <script type="application/ld+json">{payload}</script>\n'

    gsc = os.getenv("BLINKVAANI_GSC_VERIFICATION", "").strip()
    bing = os.getenv("BLINKVAANI_BING_VERIFICATION", "").strip()
    verify_tags = ""
    if gsc:
        verify_tags += f'    <meta name="google-site-verification" content="{esc(gsc)}" />\n'
    if bing:
        verify_tags += f'    <meta name="msvalidate.01" content="{esc(bing)}" />\n'

    body_shell = (
        _render_semantic_body(page)
        if page.indexable
        else f'<main id="main-content" class="pub-main"><h1>{esc(page.heading)}</h1><p>{esc(page.summary)}</p><p><a href="/">Back to homepage</a></p></main>'
    )
    return (
        "<!doctype html>\n"
        '<html lang="en">\n'
        "  <head>\n"
        '    <meta charset="utf-8" />\n'
        '    <meta name="viewport" content="width=device-width,initial-scale=1" />\n'
        '    <meta name="theme-color" content="#0F172A" />\n'
        f"    <title>{esc(page.title)}</title>\n"
        f'    <meta name="description" content="{esc(page.description)}" />\n'
        f'    <meta name="robots" content="{robots}" />\n'
        f'    <link rel="canonical" href="{esc(canonical)}" />\n'
        f"{verify_tags}"
        f'    <meta property="og:title" content="{esc(page.title)}" />\n'
        f'    <meta property="og:description" content="{esc(page.description)}" />\n'
        f'    <meta property="og:type" content="{esc(page.og_type)}" />\n'
        f'    <meta property="og:url" content="{esc(canonical)}" />\n'
        '    <meta property="og:site_name" content="BlinkVaani AI" />\n'
        f'    <meta property="og:image" content="{esc(og_image)}" />\n'
        f'    <meta property="og:image:alt" content="{esc(SOCIAL_IMAGE_ALT)}" />\n'
        '    <meta property="og:locale" content="en_IN" />\n'
        '    <meta name="twitter:card" content="summary_large_image" />\n'
        f'    <meta name="twitter:title" content="{esc(page.title)}" />\n'
        f'    <meta name="twitter:description" content="{esc(page.description)}" />\n'
        f'    <meta name="twitter:image" content="{esc(og_image)}" />\n'
        '    <link rel="icon" href="/favicon.ico" sizes="any" />\n'
        '    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />\n'
        '    <link rel="icon" href="/favicon-48x48.png" type="image/png" sizes="48x48" />\n'
        '    <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />\n'
        '    <link rel="manifest" href="/site.webmanifest" />\n'
        '    <link rel="stylesheet" href="/style.css" />\n'
        '    <link rel="stylesheet" href="/workspace.css" />\n'
        '    <link rel="stylesheet" href="/public.css" />\n'
        f"{ld_blocks}"
        "  </head>\n"
        "  <body>\n"
        f'    <div id="root" data-initial-path="{esc(page.path)}">{body_shell}</div>\n'
        '    <script type="module" src="/app.js"></script>\n'
        "  </body>\n"
        "</html>\n"
    )


def render_not_found_html() -> str:
    built = storage.ROOT / "frontend" / "public" / "404.html"
    if built.is_file():
        return built.read_text(encoding="utf8")
    return (
        "<!doctype html><html lang='en'><head><meta charset='utf-8'/>"
        "<title>Page Not Found (404) | BlinkVaani AI</title>"
        "<meta name='robots' content='noindex, nofollow'/></head>"
        "<body><h1>Page not found</h1><p><a href='/'>Back to Homepage</a></p></body></html>"
    )


for _page in ALL_PAGES:
    def _make_handler(page_meta: PageMeta = _page):
        def _serve_page():
            headers = {} if page_meta.indexable else {"X-Robots-Tag": "noindex, nofollow"}
            return HTMLResponse(render_page_html(page_meta), headers=headers)

        return _serve_page

    router.get(_page.path, include_in_schema=False)(_make_handler())


@router.get("/robots.txt", include_in_schema=False)
def robots_txt():
    base_url = site_url()
    lines = [
        "User-agent: *",
        "Allow: /",
        "Disallow: /api/",
        f"Sitemap: {base_url}/sitemap.xml",
    ]
    return PlainTextResponse("\n".join(lines) + "\n")


@router.get("/sitemap.xml", include_in_schema=False)
def sitemap_xml():
    base_url = site_url()
    entries = "\n".join(
        "  <url>"
        f"<loc>{html.escape(base_url + p.path)}</loc>"
        + (f"<lastmod>{html.escape(p.lastmod)}</lastmod>" if p.lastmod else "")
        + f"<changefreq>{p.changefreq}</changefreq>"
        f"<priority>{p.priority}</priority>"
        "</url>"
        for p in PUBLIC_PAGES
    )
    body = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{entries}\n"
        "</urlset>\n"
    )
    return Response(content=body, media_type="application/xml; charset=utf-8")
