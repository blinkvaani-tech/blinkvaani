"""Public website pages, dynamic SEO metadata, sitemap.xml, robots.txt, and 404 handling."""

import html
import json
import os
import re
from dataclasses import dataclass
from datetime import UTC, datetime
from email.utils import format_datetime
from urllib.parse import urlsplit

from fastapi import APIRouter, Response
from fastapi.responses import HTMLResponse, PlainTextResponse

from . import storage

router = APIRouter(tags=["Public website & SEO"])
DEFAULT_SITE_URL = "https://blinkvaani.in"
MANIFEST_PATH = storage.ROOT / "blinkvaani" / "seo_routes.json"
SOCIAL_IMAGE_PATH = "/og-image.png"
SOCIAL_IMAGE_ALT = (
    "BlinkVaani AI – Your Eyes. Your Voice. "
    "AI-Powered Assistive Communication on blinkvaani.in"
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
        for entry in raw.split(","):
            item = entry.strip().lower()
            if not item:
                continue
            if "://" in item:
                item = (urlsplit(item).hostname or "").lower()
            else:
                item = item.split("/")[0].split(":")[0]
            if item:
                hosts.add(item)
    if not os.getenv("BLINKVAANI_HOST"):
        hosts.add("localhost")
    return hosts


def asset_availability() -> dict[str, bool]:
    assets = storage.ROOT / "assets"
    team = assets / "team"

    def exists_any(*candidates) -> bool:
        return any(path.is_file() and not path.is_symlink() for path in candidates)

    return {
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


def _render_section_list(sections: list[dict]) -> str:
    esc = lambda v: html.escape(v, quote=True)
    parts: list[str] = []
    for sec in sections:
        paras = "".join(f"<p>{esc(p)}</p>" for p in sec.get("paragraphs", []))
        raw_items = sec.get("items", [])
        items = (
            "<ul>" + "".join(f"<li>{esc(item)}</li>" for item in raw_items) + "</ul>"
            if raw_items
            else ""
        )
        raw_links = sec.get("links", [])
        links = (
            "<p>" + " · ".join(
                f'<a href="{esc(lnk["path"])}">{esc(lnk["label"])}</a>' for lnk in raw_links
            ) + "</p>"
            if raw_links
            else ""
        )
        parts.append(f"<section><h2>{esc(sec['heading'])}</h2>{paras}{items}{links}</section>")
    return "".join(parts)


def _render_semantic_body(page: PageMeta) -> str:
    esc = lambda v: html.escape(v, quote=True)
    nav_links = " · ".join(
        f'<a href="{esc(p.path)}">{esc(p.breadcrumb_label or p.heading)}</a>'
        for p in PUBLIC_PAGES
        if not p.article and p.path != "/privacy"
    )
    semantic_sections = _MANIFEST.get("semantic_sections", {})
    extra = ""
    if page.article:
        sec_html = "".join(
            f"<section><h2>{esc(sec['heading'])}</h2>"
            + "".join(f"<p>{esc(para)}</p>" for para in sec["paragraphs"])
            + "</section>"
            for sec in page.article.get("sections", [])
        )
        related_links = page.article.get("relatedPaths", [])
        related_html = (
            '<nav aria-label="Related guides"><p>'
            + " · ".join(f'<a href="{esc(lnk["path"])}">{esc(lnk["label"])}</a>' for lnk in related_links)
            + "</p></nav>"
            if related_links
            else ""
        )
        extra = (
            f"{sec_html}<p>Author: {esc(page.article['author'])} · "
            f"Updated {esc(page.article['updatedAt'])}</p>{related_html}"
        )
    elif page.path == "/resources":
        articles = _MANIFEST.get("articles", [])
        extra = (
            _render_section_list(semantic_sections.get("/resources", []))
            + "<section><h2>Educational Articles &amp; Guides</h2><ul>"
            + "".join(
                f'<li><a href="{esc(a["path"])}">{esc(a["title"])}</a> — {esc(a["summary"])}</li>'
                for a in articles
            )
            + "</ul></section>"
        )
    elif page.path == "/faq":
        extra = (
            "".join(
                f"<section><h2>{esc(item['question'])}</h2><p>{esc(item['answer'])}</p></section>"
                for item in _MANIFEST.get("faq_items", [])
            )
            + '<nav aria-label="Related resources"><p><a href="/guest">Try Communication Studio as Guest</a> · '
            '<a href="/how-it-works">How BlinkVaani Works</a> · <a href="/resources">Browse All Guides</a></p></nav>'
        )
    else:
        extra = _render_section_list(semantic_sections.get(page.path, []))
        if page.path == "/":
            articles = _MANIFEST.get("articles", [])
            guide_links = "".join(
                f'<li><a href="{esc(a["path"])}">{esc(a["title"])}</a> — {esc(a["summary"])}</li>'
                for a in articles
            )
            extra += f"<section><h2>Technical Eye-Blink &amp; Machine Learning Guides</h2><ul>{guide_links}</ul></section>"

    hero_html = (
        '<section class="pub-hero"><div>'
        '<span class="pub-kicker">BlinkVaani AI · Your Eyes. Your Voice.</span>'
        f"<h1>{esc(page.heading)}</h1>"
        f'<p class="pub-hero-sub">{esc(page.summary)}</p>'
        '<div class="pub-cta-row">'
        '<a href="/login" class="pub-btn-primary">Let\'s Start →</a>'
        '<a href="/guest" class="pub-btn-secondary">Try as Guest</a>'
        "</div></div></section>"
        if page.path == "/"
        else f'<h1>{esc(page.heading)}</h1><p class="pub-lead">{esc(page.summary)}</p>'
    )
    return (
        '<div class="site"><header class="pub-header"><div class="pub-nav-inner">'
        '<a href="/" class="pub-logo"><span>BlinkVaani</span> <em>AI</em></a>'
        f'<nav aria-label="Primary">{nav_links}</nav>'
        "</div></header>"
        '<main id="main-content" class="pub-main">'
        f"{hero_html}{extra}"
        "</main>"
        '<footer class="pub-footer"><p>BlinkVaani AI · Your Eyes. Your Voice. · '
        'Sharadchandra Pawar College of Engineering and Technology, Someshwarnagar, Baramati (SPPU, 2026–2027) · '
        '<a href="/about">About</a> · <a href="/features">Features</a> · '
        '<a href="/how-it-works">How It Works</a> · <a href="/research">Research</a> · '
        '<a href="/team">Team</a> · <a href="/faq">FAQ</a> · <a href="/contact">Contact</a> · '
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

    hreflang_tags = ""
    if page.indexable:
        hreflang_tags = (
            f'    <link rel="alternate" hreflang="en-IN" href="{esc(canonical)}" />\n'
            f'    <link rel="alternate" hreflang="en" href="{esc(canonical)}" />\n'
            f'    <link rel="alternate" hreflang="x-default" href="{esc(canonical)}" />\n'
        )
    article_tags = ""
    if page.article:
        article_tags = (
            f'    <meta property="article:published_time" content="{esc(page.article["publishedAt"])}" />\n'
            f'    <meta property="article:modified_time" content="{esc(page.article["updatedAt"])}" />\n'
            f'    <meta property="article:section" content="{esc(page.article["kicker"])}" />\n'
        )

    app_script = _MANIFEST.get("app_script") or "/app.js"
    preload_scripts = _MANIFEST.get("preload_scripts") or [app_script]
    preload_tags = "".join(
        f'    <link rel="modulepreload" href="{esc(href)}" />\n'
        for href in preload_scripts
    )
    ws_css = _MANIFEST.get("workspace_css")
    inline_public_css = _MANIFEST.get("inline_public_css")
    is_workspace = page.path in {"/guest", "/dashboard", "/caregiver", "/admin"}
    if is_workspace and ws_css:
        style_block = f'    <link rel="stylesheet" href="{esc(ws_css)}" />\n'
    elif inline_public_css:
        style_block = f"    <style>{inline_public_css}</style>\n"
        if ws_css:
            style_block += f'    <meta name="blinkvaani-workspace-css" content="{esc(ws_css)}" />\n'
    else:
        style_block = (
            '    <link rel="stylesheet" href="/style.css" />\n'
            '    <link rel="stylesheet" href="/workspace.css" />\n'
            '    <link rel="stylesheet" href="/public.css" />\n'
        )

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
        '    <meta name="author" content="BlinkVaani AI Project Team" />\n'
        f'    <meta name="robots" content="{robots}" />\n'
        f'    <link rel="canonical" href="{esc(canonical)}" />\n'
        f"{hreflang_tags}"
        f"{verify_tags}"
        f'    <meta property="og:title" content="{esc(page.title)}" />\n'
        f'    <meta property="og:description" content="{esc(page.description)}" />\n'
        f'    <meta property="og:type" content="{esc(page.og_type)}" />\n'
        f'    <meta property="og:url" content="{esc(canonical)}" />\n'
        '    <meta property="og:site_name" content="BlinkVaani AI" />\n'
        f'    <meta property="og:image" content="{esc(og_image)}" />\n'
        '    <meta property="og:image:type" content="image/png" />\n'
        '    <meta property="og:image:width" content="1200" />\n'
        '    <meta property="og:image:height" content="630" />\n'
        f'    <meta property="og:image:alt" content="{esc(SOCIAL_IMAGE_ALT)}" />\n'
        '    <meta property="og:locale" content="en_IN" />\n'
        '    <meta property="og:locale:alternate" content="hi_IN" />\n'
        '    <meta property="og:locale:alternate" content="mr_IN" />\n'
        f"{article_tags}"
        '    <meta name="twitter:card" content="summary_large_image" />\n'
        f'    <meta name="twitter:title" content="{esc(page.title)}" />\n'
        f'    <meta name="twitter:description" content="{esc(page.description)}" />\n'
        f'    <meta name="twitter:image" content="{esc(og_image)}" />\n'
        f'    <link rel="alternate" type="application/rss+xml" title="BlinkVaani AI Guides &amp; Updates" href="{esc(base_url)}/feed.xml" />\n'
        '    <link rel="icon" href="/favicon.ico" sizes="any" />\n'
        '    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />'
        '\n    <link rel="icon" href="/favicon-48x48.png" type="image/png" sizes="48x48" />\n'
        '    <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />\n'
        '    <link rel="manifest" href="/site.webmanifest" />\n'
        f"{style_block}"
        f"{preload_tags}"
        f"{ld_blocks}"
        "  </head>\n"
        "  <body>\n"
        f'    <div id="root" data-initial-path="{esc(page.path)}">{body_shell}</div>\n'
        f'    <script type="module" src="{esc(app_script)}"></script>\n'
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
            headers = (
                {"X-Robots-Tag": "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"}
                if page_meta.indexable
                else {"X-Robots-Tag": "noindex, nofollow"}
            )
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
    assets = asset_availability()

    def page_images(page: PageMeta) -> str:
        imgs: list[tuple[str, str]] = []
        if page.path in {"/", "/about", "/features", "/how-it-works", "/research", "/team"} or page.article:
            imgs.append((f"{base_url}/og-image.png", page.title))
        if page.path == "/team":
            if assets.get("bhumika"):
                imgs.append((f"{base_url}/assets/team/chavan-bhumika.webp", "Bhumika Vilas Chavan — BlinkVaani AI Computer Engineering"))
            if assets.get("trupti"):
                imgs.append((f"{base_url}/assets/team/jadhav-trupti.webp", "Trupti Vitthal Jadhav — BlinkVaani AI Computer Engineering"))
        return "".join(
            f"<image:image><image:loc>{html.escape(loc)}</image:loc><image:title>{html.escape(title)}</image:title></image:image>"
            for loc, title in imgs
        )

    entries = "\n".join(
        "  <url>"
        f"<loc>{html.escape(base_url + p.path)}</loc>"
        + (f"<lastmod>{html.escape(p.lastmod)}</lastmod>" if p.lastmod else "")
        + f"<changefreq>{p.changefreq}</changefreq>"
        f"<priority>{p.priority}</priority>"
        + page_images(p)
        + "</url>"
        for p in PUBLIC_PAGES
    )
    body = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
        'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'
        f"{entries}\n"
        "</urlset>\n"
    )
    return Response(content=body, media_type="application/xml; charset=utf-8")


@router.get("/feed.xml", include_in_schema=False)
def feed_xml():
    base_url = site_url()
    articles = _MANIFEST.get("articles", [])
    items: list[tuple[str, str, str, str]] = []
    for art in articles:
        dt = datetime.strptime(art["updatedAt"], "%Y-%m-%d").replace(tzinfo=UTC)
        items.append((art["title"], f"{base_url}{art['path']}", art["description"], format_datetime(dt)))
    for page in PUBLIC_PAGES:
        if not page.article and page.path in {"/", "/research", "/how-it-works", "/features"}:
            dt = datetime.strptime(page.lastmod or "2026-12-16", "%Y-%m-%d").replace(tzinfo=UTC)
            items.append((page.title, f"{base_url}{page.path}", page.description, format_datetime(dt)))
    items_xml = "\n".join(
        f"    <item><title>{html.escape(t)}</title><link>{html.escape(link)}</link>"
        f'<guid isPermaLink="true">{html.escape(link)}</guid>'
        f"<pubDate>{html.escape(pub)}</pubDate><description>{html.escape(desc)}</description></item>"
        for t, link, desc, pub in items
    )
    body = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n'
        "  <channel>\n"
        "    <title>BlinkVaani AI — Eye-Blink Assistive Communication &amp; ML Research</title>\n"
        f"    <link>{html.escape(base_url)}/</link>\n"
        f'    <atom:link href="{html.escape(base_url)}/feed.xml" rel="self" type="application/rss+xml" />\n'
        "    <description>Technical articles, Eye Aspect Ratio guides, and updates from the BlinkVaani AI SPPU Computer Engineering project.</description>\n"
        "    <language>en-IN</language>\n"
        f"{items_xml}\n"
        "  </channel>\n"
        "</rss>\n"
    )
    return Response(content=body, media_type="application/rss+xml; charset=utf-8")


@router.get("/llms.txt", include_in_schema=False)
def llms_txt():
    built = storage.ROOT / "frontend" / "public" / "llms.txt"
    if built.is_file():
        return PlainTextResponse(built.read_text(encoding="utf8"))
    base_url = site_url()
    lines = [
        "# BlinkVaani AI",
        "",
        f"- Canonical Website: {base_url}/",
        f"- Sitemap: {base_url}/sitemap.xml",
        f"- RSS Feed: {base_url}/feed.xml",
    ]
    return PlainTextResponse("\n".join(lines) + "\n")


_indexnow_key = os.getenv("BLINKVAANI_INDEXNOW_KEY", "").strip()
if _indexnow_key and re.fullmatch(r"[A-Za-z0-9-]{8,128}", _indexnow_key):
    def _indexnow_txt():
        return PlainTextResponse(f"{_indexnow_key}\n")

    router.get(f"/{_indexnow_key}.txt", include_in_schema=False)(_indexnow_txt)
