# BlinkVaani AI — Production SEO Architecture

**Official Canonical Origin:** `https://www.blinkvaani.in`  
**Brand Name:** BlinkVaani AI — *Your Eyes. Your Voice.*  
**Academic Project:** Decoding of Morse Code from Eye Blinks Using Machine Learning (Department of Computer Engineering, Sharadchandra Pawar College of Engineering and Technology, Someshwarnagar, Baramati — Savitribai Phule Pune University, 2026–2027)

---

## 1. Single Source of Truth Architecture

All SEO metadata, route definitions, breadcrumbs, FAQ items, educational articles, and Schema.org graphs originate from a centralized typed configuration:

- [frontend/src/seo-config.ts](frontend/src/seo-config.ts): Route titles, meta descriptions, canonical paths, primary keyword intent, indexability flags, `FAQ_ITEMS`, `RESOURCE_ARTICLES`, and `NONINDEXED_SEO_PAGES`.
- [frontend/src/seo.ts](frontend/src/seo.ts): Canonical URL helpers, Open Graph / Twitter Card generators, Schema.org JSON-LD graph builders (`WebSite`, `Organization`, `SoftwareApplication`, `WebPage`, `AboutPage`, `ContactPage`, `CollectionPage`, `FAQPage`, `Article`, `ItemList`/`Person`, `BreadcrumbList`), and `404` config.
- [frontend/src/seo-component.tsx](frontend/src/seo-component.tsx): `<SeoHead>` mounts inside `App` to keep `document.title`, `meta[name="description"]`, `meta[name="robots"]`, `<link rel="canonical">`, `og:*`, `twitter:*`, `<html lang>`, and JSON-LD scripts synchronized during client-side React navigation.
- [frontend/scripts/build-pages.cjs](frontend/scripts/build-pages.cjs): Compiles the TypeScript SEO modules with `esbuild` to prerender all **24** HTML routes + `404.html`, generate `sitemap.xml`, `robots.txt`, `_headers`, and sync [blinkvaani/seo_routes.json](blinkvaani/seo_routes.json) cleanly so [blinkvaani/public_web.py](blinkvaani/public_web.py) serves identical metadata on FastAPI.

---

## 2. Indexed vs Non-Indexed Routes

| Route | Title | Indexable | Schema Types |
|---|---|---|---|
| `/` | BlinkVaani AI – Eye Blink to Text & Voice Communication | Yes | `WebSite`, `Organization`, `SoftwareApplication` |
| `/about` | About BlinkVaani AI \| Eye-Blink Communication Project | Yes | `AboutPage`, `BreadcrumbList` |
| `/features` | Eye-Blink Communication Features \| BlinkVaani AI | Yes | `WebPage`, `BreadcrumbList` |
| `/how-it-works` | How Eye-Blink Morse Code Communication Works \| BlinkVaani AI | Yes | `WebPage`, `BreadcrumbList` |
| `/research` | Machine Learning & Eye-Blink Research \| BlinkVaani AI | Yes | `WebPage`, `BreadcrumbList` |
| `/resources` | Eye-Blink Communication Guides & Resources \| BlinkVaani AI | Yes | `CollectionPage`, `BreadcrumbList` |
| `/resources/how-eye-blink-communication-works` | How Eye-Blink Communication Works \| BlinkVaani AI Guide | Yes | `WebPage`, `BreadcrumbList`, `Article` |
| `/resources/eye-aspect-ratio-explained` | Eye Aspect Ratio (EAR) Blink Detection Explained \| BlinkVaani AI | Yes | `WebPage`, `BreadcrumbList`, `Article` |
| `/resources/morse-code-for-eye-blinks` | Morse Code Eye-Blink Communication Guide \| BlinkVaani AI | Yes | `WebPage`, `BreadcrumbList`, `Article` |
| `/resources/mediapipe-vs-dlib-eye-tracking` | MediaPipe vs Dlib Eye-Blink Detection \| BlinkVaani AI | Yes | `WebPage`, `BreadcrumbList`, `Article` |
| `/resources/privacy-in-browser-computer-vision` | Privacy in Browser Eye-Blink Computer Vision \| BlinkVaani AI | Yes | `WebPage`, `BreadcrumbList`, `Article` |
| `/team` | Meet Our Team & Project Guide \| BlinkVaani AI | Yes | `WebPage`, `BreadcrumbList`, `ItemList`, `Person` |
| `/faq` | Eye-Blink Communication FAQ \| BlinkVaani AI | Yes | `FAQPage`, `BreadcrumbList` |
| `/contact` | Contact BlinkVaani AI \| Feedback & Project Inquiries | Yes | `ContactPage`, `BreadcrumbList` |
| `/privacy` | Privacy Policy, Consent & Terms \| BlinkVaani AI | Yes | `WebPage`, `BreadcrumbList` |
| `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password` | Account Auth Routes | No (`noindex, nofollow` + `X-Robots-Tag`) | — |
| `/guest` | Try Eye-Blink Communication Online \| BlinkVaani AI | No (`noindex, nofollow` + `X-Robots-Tag`) | — |
| `/dashboard`, `/caregiver`, `/admin` | Role-Protected Portals | No (`noindex, nofollow` + `X-Robots-Tag` + auth) | — |
| `/404.html` & unknown paths | Page Not Found (404) \| BlinkVaani AI | No (`404` + `noindex, nofollow`) | — |

---

## 3. Canonical Normalization, Sitemap, Robots & Social Assets

- **Canonical Host (`https://www.blinkvaani.in`):** [frontend/worker/index.ts](frontend/worker/index.ts) issues `301` redirects on `GET`/`HEAD` requests from apex `blinkvaani.in`, insecure `http://`, and `blinkvaani.pages.dev` to `https://www.blinkvaani.in` while preserving paths and query parameters. Domain-level Cloudflare Redirect Rules are also documented in [DEPLOYMENT.md](DEPLOYMENT.md).
- **Sitemap (`https://www.blinkvaani.in/sitemap.xml`):** Auto-generated from `PUBLIC_SEO_PAGES` with 15 canonical URLs and explicit `lastmod` dates; private, auth, guest, and API routes are excluded.
- **Robots (`https://www.blinkvaani.in/robots.txt`):** Uses `Allow: /`, `Disallow: /api/`, and `Sitemap: https://www.blinkvaani.in/sitemap.xml` so crawlers can inspect HTML `<meta name="robots" content="noindex, nofollow" />` and `X-Robots-Tag` directives directly on auth/guest/dashboard routes.
- **Social Card & Favicons:** Served from `frontend/public/` (`og-image.png` at 1200×630 px, `favicon.ico`, `favicon.svg`, `favicon-48x48.png`, `apple-touch-icon.png`, `android-chrome-192x192.png`, `android-chrome-512x512.png`, and `site.webmanifest`).
- **Camera Permissions Compatibility:** Both Cloudflare `_headers` and FastAPI HTTP responses preserve `Permissions-Policy: camera=(self), microphone=(), geolocation=()` alongside CSP permitting local MediaPipe WASM execution.
