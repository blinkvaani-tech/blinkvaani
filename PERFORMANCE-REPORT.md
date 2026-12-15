# BlinkVaani AI — Performance & Asset Verification Report

> All timings and asset measurements below reflect actual local headless Edge (`Playwright`) and `esbuild` outputs recorded after the final code edit. Live Lighthouse field scores are not fabricated and should be measured via PageSpeed Insights once production environment variables (`BLINKVAANI_BACKEND_URL`) are active on `https://www.blinkvaani.in`.

---

## 1. Code Splitting & Public Homepage Asset Footprint

Using `esbuild --splitting --format=esm --outdir=public --chunk-names=chunks/[name]-[hash]`:

- **Before optimization (monolithic bundle):** `frontend/public/app.js` was **`599.1 kb`**, loading MediaPipe vision, Studio, Workspace, and all 15 Admin pages on homepage `/` visits.
- **After code splitting:**
  - `frontend/public/app.js`: **`360.7 kb`** (`369,320` bytes minified ESM entry; ~40% smaller entry script)
  - Lazy MediaPipe `@mediapipe/tasks-vision` loader chunk (`vision_bundle-*.js`): **`151.6 kb`** — loaded **only** when starting browser camera inside `/guest` or Workspace Studio.
  - Lazy Admin portal & ML modules (`admin-portal-*.js`, `admin-accounts-*.js`, `admin-ml-*.js`, `workspace-*.js`, `communication-tools-*.js`): loaded **only** inside authenticated or workspace routes.

### Public Static Assets Inventory (`frontend/public/`)

| Asset | Size (Bytes) | Purpose |
|---|---|---|
| `index.html` | `6,539` | Prerendered homepage shell + metadata + JSON-LD |
| `app.js` | `369,320` | Split React entry module |
| `public.css` | `18,119` | Public design system tokens & responsive layout |
| `style.css` | `6,950` | Base shell styles |
| `workspace.css` | `4,168` | Studio & portal utility layout |
| `og-image.png` | `258,838` | 1200×630 branded Open Graph sharing image |
| `favicon.svg` / `favicon.ico` | `392` / `2,213` | Scalable vector & multi-size browser icons |
| `android-chrome-192x192.png` / `512x512.png` | `4,716` / `14,110` | Manifest & Chrome Android icons |
| `apple-touch-icon.png` / `favicon-48x48.png` | `4,468` / `1,035` | iOS home screen & search icon |
| `sitemap.xml` / `robots.txt` / `_headers` | `2,423` / `86` / `2,316` | Search discovery & security headers |
| MediaPipe WASM (`4` runtime files) | `336 KB` – `14.1 MiB` | All under Cloudflare's 25 MiB asset cap; **never loaded on homepage** |

---

## 2. Observed Local Headless Chromium Navigation Metrics (`/`)

Measured via Playwright (`msedge`, viewport `1366×900`, `waitUntil: 'networkidle'`):

- **`DOMContentLoaded` (`domContentLoadedEventEnd`):** **`201 ms`**
- **`load` (`loadEventEnd`):** **`201 ms`**
- **Cumulative Layout Shift (CLS):** **`0`**
- **Network requests executed on `/` homepage:** `["/", "/api/info", "/api/portal", "/app.js", "/chunks/chunk-MDMLB2QN.js", "/chunks/chunk-REZJ6BKL.js", "/chunks/chunk-Y6SLVHK3.js", "/favicon.svg", "/public.css", "/style.css", "/workspace.css"]` — confirming **zero MediaPipe WASM, `vision_bundle`, or Admin chunks requested on homepage load**.

---

## 3. Caching & Privacy Headers Configured

- **`/chunks/*`:** `Cache-Control: public, max-age=31536000, immutable` (content-hashed bundles)
- **`/mediapipe/*`:** `Cache-Control: public, max-age=604800`
- **`/assets/*`:** `Cache-Control: public, max-age=86400`
- **`/api/*` & private auth/portal routes:** `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`, never cached by Cloudflare or browsers
- **`/*` global headers:** `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, plus `Content-Security-Policy`
