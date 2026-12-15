# BlinkVaani AI — Technical SEO Audit Report

## Phase 1 Baseline Audit Findings (Pre-Upgrade)

1. **Duplicate Domain Access (`blinkvaani.in` vs `www.blinkvaani.in`):**
   - *Severity:* High. Live DNS served `200 OK` on both apex `blinkvaani.in` and `www.blinkvaani.in`, while repo configs (`DEFAULT_SITE_URL`, `render.yaml`, `.env.example`) referenced non-`www` URLs.
   - *Resolution:* Standardized canonical domain across frontend, backend, `render.yaml`, `.env.example`, and Worker redirect logic to `https://www.blinkvaani.in` with `301` redirects from apex/HTTP/`blinkvaani.pages.dev`.
2. **Stale Client-Side Head Tags on Navigation:**
   - *Severity:* High. React navigation updated only `document.title` without updating `<meta name="description">`, `<link rel="canonical">`, `og:*` tags, `robots`, or JSON-LD scripts.
   - *Resolution:* Added centralized `seo-config.ts`, `seo.ts`, and `<SeoHead>` (`seo-component.tsx`).
3. **Robots.txt Blocking `noindex` Discovery:**
   - *Severity:* Medium. `robots.txt` previously contained `Disallow: /login`, `/guest`, `/dashboard`, `/caregiver`, `/admin`, preventing crawlers from reading `<meta name="robots" content="noindex, nofollow" />`.
   - *Resolution:* Simplified `robots.txt` to `Allow: /` + `Disallow: /api/`, enforced `noindex, nofollow` meta tags AND HTTP `X-Robots-Tag: noindex, nofollow` across Cloudflare `_headers`, `[[path]].ts`, and FastAPI routes, while keeping server-side `401`/`403` auth enforcement intact.
4. **Missing 404 HTML Response & Headers:**
   - *Severity:* Medium. Worker asset fallback previously returned raw 9-byte plain-text `Not found` without `noindex`, and FastAPI `StaticFiles` returned JSON/plain `404` without `X-Robots-Tag`.
   - *Resolution:* Generated `frontend/public/404.html`, served styled HTML `404` responses with HTTP `404` status and `X-Robots-Tag: noindex, nofollow` in both `frontend/worker/index.ts` and `blinkvaani/api.py`.
5. **Missing Branded Social Card & Complete Favicon Suite:**
   - *Severity:* Medium. Only `favicon.svg` existed (`og:image`, `favicon.ico`, `apple-touch-icon.png`, Android icons, and `site.webmanifest` were missing).
   - *Resolution:* Generated committed PNG icons, multi-size `favicon.ico`, `site.webmanifest`, and 1200×630 `og-image.png`.
6. **Monolithic Frontend Bundle (`599.1kb`) & Minimal Prerender HTML:**
   - *Severity:* Medium. Homepage previously downloaded MediaPipe, Studio tools, Workspace, and 15 Admin portal pages inside one JS bundle.
   - *Resolution:* Switched to `esbuild --splitting --format=esm`, dropping `public/app.js` to `360.7kb` and deferring `vision_bundle` (`151.6kb`) and Admin/Workspace chunks off homepage initial load; expanded initial semantic HTML inside `#root`.
7. **Missing Restored `/research`, `/resources` & `/faq` Pages:**
   - *Severity:* High. Restored `/research`, created `/resources` + 5 original educational guides (`Article` + `BreadcrumbList`), and created `/faq` (`FAQPage`), linked cleanly across nav, homepage, and 4-column footer.

---

## Automated Verification Results (Observed After Final Edit)

| Check | Command | Observed Result |
|---|---|---|
| TypeScript check | `npm --prefix frontend run check` | Passed (0 errors) |
| Split production build | `npm --prefix frontend run build` | Passed (`app.js 360.7kb`, 4 MediaPipe WASM files, 24 HTML routes + `404.html`) |
| Automated SEO suite | `npm --prefix frontend run test:seo` | `PASS` (15 indexable URLs, 9 noindex routes, favicons, OG image, JSON-LD, sitemap, robots, HTTP 404, headers, isolation) |
| Browser vision & fallback | `node frontend/tests/browser-vision.cjs` | `PASS` |
| Hindi & Marathi locales | `node frontend/tests/locales.cjs` | `PASS` |
| Public site, Back/Forward & `axe-core` | `node frontend/tests/public-site.cjs` | `PASS` (zero WCAG 2.1 AA violations) |
| Research trial workflow | `node frontend/tests/research.cjs` | `PASS` |
| End-to-end workflows (timed Morse, calibration, portal, guest) | `node frontend/tests/workflows.cjs` | `PASS` (5 workflow suites) |
| Python linter | `.\.blinkvaani-env\Scripts\python.exe -m ruff check blinkvaani tests scripts` | `All checks passed!` |
| Python test suite | `.\.blinkvaani-env\Scripts\python.exe -m unittest discover -s tests -v` | 39 tests run: **38 passed, 1 skipped** (`test_postgres_account_to_acknowledgment` requires `BLINKVAANI_TEST_POSTGRES_URL`) |
| IndexNow URL builder | `.\.blinkvaani-env\Scripts\python.exe scripts/submit_indexnow.py --dry-run` | Prepared 15 public canonical URLs cleanly |

---

## Remaining Manual Cloudflare & Hosting Steps

1. Set `BLINKVAANI_BACKEND_URL` in **Cloudflare → Workers & Pages → `blinkvaani` → Settings → Variables and Secrets** (currently unconfigured on live production, causing `/api/health` on `www.blinkvaani.in` to report `Cloud backend URL is not configured in Cloudflare Pages`).
2. Add Cloudflare Domain **Redirect Rules** (documented in [DEPLOYMENT.md](DEPLOYMENT.md)) for apex `blinkvaani.in` and `http://` to `https://www.blinkvaani.in` (`301`).
3. Verify `www.blinkvaani.in` in Google Search Console and Bing Webmaster Tools using [SEARCH-CONSOLE-SETUP.md](SEARCH-CONSOLE-SETUP.md).
