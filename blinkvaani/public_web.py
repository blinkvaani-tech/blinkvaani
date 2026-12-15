"""Public website pages, dynamic SEO metadata, sitemap.xml, and robots.txt."""

import html
import json
import os
from dataclasses import dataclass
from urllib.parse import urlsplit

from fastapi import APIRouter, Response
from fastapi.responses import HTMLResponse, PlainTextResponse

from . import storage

router = APIRouter(tags=["Public website & SEO"])
DEFAULT_SITE_URL = "https://blinkvaani.in"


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


PUBLIC_PAGES: tuple[PageMeta, ...] = (
    PageMeta(
        path="/",
        title="BlinkVaani AI – Eye Blink to Text, Voice and Morse Code Communication",
        description=(
            "BlinkVaani AI is an assistive communication platform that converts intentional eye blinks "
            "into text and speech using computer vision, machine learning and Morse code."
        ),
        heading="Your Eyes. Your Voice.",
        summary=(
            "Transform eye blinks into meaningful text and speech using computer vision, Dlib facial landmarks, "
            "personalized timing or machine learning, and Morse code. Developed at Sharadchandra Pawar College "
            "of Engineering and Technology under Savitribai Phule Pune University (2026–2027)."
        ),
        changefreq="weekly",
        priority="1.0",
    ),
    PageMeta(
        path="/about",
        title="About Project | BlinkVaani AI",
        description=(
            "Learn about the BlinkVaani AI academic project: problem statement, motivation, "
            "assistive communication objectives, and proposed eye-blink Morse solution."
        ),
        heading="About BlinkVaani AI",
        summary=(
            "Decoding of Morse Code from Eye Blinks Using Machine Learning enables hands-free text composition, "
            "speech synthesis, and optional caregiver alerts on standard consumer hardware."
        ),
    ),
    PageMeta(
        path="/features",
        title="Features | BlinkVaani AI",
        description=(
            "Explore BlinkVaani AI capabilities: Eye-to-Text, Eye-to-Voice, ML classification, "
            "calibration profiles, word prediction, and caregiver support."
        ),
        heading="Features and Capabilities",
        summary=(
            "Explore assistive communication tools across live eye-blink decoding, "
            "personal timing calibration, multilingual speech, caregiver messaging, and portal administration."
        ),
    ),
    PageMeta(
        path="/how-it-works",
        title="How It Works | BlinkVaani AI",
        description=(
            "Interactive pipeline architecture of BlinkVaani AI: Dlib 68 facial landmarks, "
            "Eye Aspect Ratio calculation, blink classification, Morse decoding, and control scanning."
        ),
        heading="How BlinkVaani Works",
        summary=(
            "From webcam capture to spoken words in an interactive four-stage pipeline: Facial Landmark Alignment, "
            "EAR & Quality Checks, Blink Classifier & Morse Decoder, and Voice & Caregiver Output."
        ),
    ),
    PageMeta(
        path="/team",
        title="Our Team | BlinkVaani AI",
        description=(
            "Meet the BlinkVaani AI project team — Chavan Bhumika, Jadhav Trupti, and Bengare Bhagyashree — "
            "guided by Prof. Dhumal S.N. at SPCOET, Someshwarnagar, Baramati."
        ),
        heading="Meet Our Team",
        summary=(
            "Final-year Computer Engineering project team at Sharadchandra Pawar College of Engineering and Technology, "
            "Someshwarnagar, Baramati (Savitribai Phule Pune University, 2026–2027)."
        ),
    ),
    PageMeta(
        path="/contact",
        title="Contact | BlinkVaani AI",
        description=(
            "Contact the BlinkVaani AI academic project team and send accessibility feedback or inquiries."
        ),
        heading="Contact and Feedback",
        summary=(
            "Reach the Computer Engineering project team at Sharadchandra Pawar College of Engineering and Technology "
            "or submit feedback to the application administrator."
        ),
        priority="0.6",
    ),
    PageMeta(
        path="/privacy",
        title="Privacy & Terms | BlinkVaani AI",
        description=(
            "Privacy notice, local camera frame handling, guest data rules, research consent policy, "
            "and academic prototype limitations for BlinkVaani AI."
        ),
        heading="Privacy Policy and Terms",
        summary=(
            "Camera frames are processed transiently without default video recording. Guest sessions remain temporary "
            "in the browser, and account owners control history retention, exports, research consent, and deletion."
        ),
        priority="0.5",
    ),
)

NONINDEXED_SPA_PAGES: tuple[PageMeta, ...] = (
    PageMeta(
        path="/login",
        title="Sign in | BlinkVaani AI",
        description="Sign in to access your BlinkVaani AI user, caregiver, or administrator workspace.",
        heading="Welcome back",
        summary="Sign in to access your personalized BlinkVaani AI workspace.",
        indexable=False,
    ),
    PageMeta(
        path="/register",
        title="Create Account | BlinkVaani AI",
        description="Register a BlinkVaani AI communicator or caregiver account.",
        heading="Create your account",
        summary="Create a free BlinkVaani AI communicator or caregiver account.",
        indexable=False,
    ),
    PageMeta(
        path="/verify-email",
        title="Verify Email | BlinkVaani AI",
        description="Verify your BlinkVaani AI account email address.",
        heading="Verify email",
        summary="Enter the verification code sent to your email address.",
        indexable=False,
    ),
    PageMeta(
        path="/forgot-password",
        title="Forgot Password | BlinkVaani AI",
        description="Request a password reset code for your BlinkVaani AI account.",
        heading="Forgot password",
        summary="Request a single-use password reset code.",
        indexable=False,
    ),
    PageMeta(
        path="/reset-password",
        title="Reset Password | BlinkVaani AI",
        description="Set a new password for your BlinkVaani AI account.",
        heading="Reset password",
        summary="Reset your BlinkVaani AI password using your verification code.",
        indexable=False,
    ),
    PageMeta(
        path="/guest",
        title="Guest Communication Studio | BlinkVaani AI",
        description="Try BlinkVaani AI eye-blink and manual Morse communication in temporary guest mode.",
        heading="Guest Communication Studio",
        summary="Temporary assistive communication workspace without requiring login or registration.",
        indexable=False,
    ),
    PageMeta(
        path="/dashboard",
        title="User Workspace | BlinkVaani AI",
        description="Registered user communication workspace.",
        heading="Dashboard",
        summary="Sign in to access your registered BlinkVaani AI user dashboard.",
        indexable=False,
    ),
    PageMeta(
        path="/caregiver",
        title="Caregiver Portal | BlinkVaani AI",
        description="Caregiver assistance and shared activity portal.",
        heading="Caregiver dashboard",
        summary="Sign in to access connected caregiver assistance requests.",
        indexable=False,
    ),
    PageMeta(
        path="/admin",
        title="Administrator Portal | BlinkVaani AI",
        description="BlinkVaani AI system administration portal.",
        heading="Admin dashboard",
        summary="Authorized administrator sign in required.",
        indexable=False,
    ),
)

ROUTES_BY_PATH = {page.path: page for page in (*PUBLIC_PAGES, *NONINDEXED_SPA_PAGES)}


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
    checks = {
        "bhagyashree": assets / "team" / "bhagyashree.webp",
        "bhumika": assets / "team" / "bhumika.webp",
        "trupti": assets / "team" / "trupti.webp",
        "guide": assets / "team" / "project-guide.webp",
        "collegeLogo": assets / "college-logo.webp",
    }
    return {key: path.is_file() and not path.is_symlink() for key, path in checks.items()}


def structured_data(base_url: str, page: PageMeta) -> list[dict]:
    if page.path != "/":
        return [
            {
                "@context": "https://schema.org",
                "@type": "WebPage",
                "name": page.title,
                "description": page.description,
                "url": base_url + page.path,
                "isPartOf": {"@type": "WebSite", "name": "BlinkVaani AI", "url": base_url + "/"},
            }
        ]
    return [
        {
            "@context": "https://schema.org",
            "@type": "Organization",
            "name": "BlinkVaani AI",
            "url": base_url + "/",
            "department": {
                "@type": "CollegeOrUniversity",
                "name": "Sharadchandra Pawar College of Engineering and Technology, Someshwarnagar, Baramati",
            },
        },
        {
            "@context": "https://schema.org",
            "@type": "WebSite",
            "name": "BlinkVaani AI",
            "alternateName": "Decoding of Morse Code from Eye Blinks Using Machine Learning",
            "url": base_url + "/",
            "description": page.description,
        },
    ]


def render_page_html(page: PageMeta) -> str:
    base_url = site_url()
    canonical = base_url + (page.path if page.path != "/" else "/")
    esc = lambda value: html.escape(value, quote=True)
    robots = "index, follow" if page.indexable else "noindex, nofollow"
    ld_blocks = ""
    if page.indexable:
        for item in structured_data(base_url, page):
            payload = json.dumps(item, ensure_ascii=False).replace("<", "\\u003c")
            ld_blocks += f'    <script type="application/ld+json">{payload}</script>\n'
    nav_links = "".join(
        f'<a href="{esc(p.path)}">{esc(p.heading)}</a> ' for p in PUBLIC_PAGES
    )
    noscript_fallback = (
        "<noscript>"
        "<header><strong>BlinkVaani AI</strong> — Your Eyes. Your Voice.</header>"
        f"<article><h1>{esc(page.heading)}</h1><p>{esc(page.summary)}</p>"
        f"<nav aria-label=\"Public navigation\">{nav_links}"
        '<a href="/login">Sign in</a> <a href="/guest">Try as Guest</a></nav>'
        "</article>"
        "</noscript>"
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
        f'    <meta property="og:title" content="{esc(page.title)}" />\n'
        f'    <meta property="og:description" content="{esc(page.description)}" />\n'
        '    <meta property="og:type" content="website" />\n'
        f'    <meta property="og:url" content="{esc(canonical)}" />\n'
        '    <meta property="og:site_name" content="BlinkVaani AI" />\n'
        '    <meta name="twitter:card" content="summary" />\n'
        f'    <meta name="twitter:title" content="{esc(page.title)}" />\n'
        f'    <meta name="twitter:description" content="{esc(page.description)}" />\n'
        '    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />\n'
        '    <link rel="stylesheet" href="/style.css" />\n'
        '    <link rel="stylesheet" href="/workspace.css" />\n'
        '    <link rel="stylesheet" href="/public.css" />\n'
        f"{ld_blocks}"
        "  </head>\n"
        "  <body>\n"
        f'    <div id="root" data-initial-path="{esc(page.path)}">{noscript_fallback}</div>\n'
        '    <script src="/app.js" defer></script>\n'
        "  </body>\n"
        "</html>\n"
    )


for _page in (*PUBLIC_PAGES, *NONINDEXED_SPA_PAGES):
    def _make_handler(page_meta: PageMeta = _page):
        def _serve_page():
            return HTMLResponse(render_page_html(page_meta))
        return _serve_page

    router.get(_page.path, include_in_schema=False)(_make_handler())


@router.get("/robots.txt", include_in_schema=False)
def robots_txt():
    base_url = site_url()
    lines = ["User-agent: *"]
    lines.extend(f"Allow: {p.path}" for p in PUBLIC_PAGES)
    for blocked in (
        "/api/",
        "/guest",
        "/login",
        "/register",
        "/verify-email",
        "/forgot-password",
        "/reset-password",
        "/dashboard",
        "/caregiver",
        "/admin",
    ):
        lines.append(f"Disallow: {blocked}")
    lines.append(f"Sitemap: {base_url}/sitemap.xml")
    return PlainTextResponse("\n".join(lines) + "\n")


@router.get("/sitemap.xml", include_in_schema=False)
def sitemap_xml():
    base_url = site_url()
    entries = "".join(
        "<url>"
        f"<loc>{html.escape(base_url + p.path)}</loc>"
        f"<changefreq>{p.changefreq}</changefreq>"
        f"<priority>{p.priority}</priority>"
        "</url>"
        for p in PUBLIC_PAGES
    )
    body = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        f"{entries}"
        "</urlset>\n"
    )
    return Response(content=body, media_type="application/xml; charset=utf-8")
