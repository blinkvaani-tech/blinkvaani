# Google Search Console & Bing Webmaster Tools Setup Guide

## 1. Google Search Console Setup (`blinkvaani.in` / `www.blinkvaani.in`)

### Step A — Verify Ownership via Cloudflare DNS TXT (Recommended)
1. Open [Google Search Console](https://search.google.com/search-console) and click **Add property**.
2. Select **Domain** property type and enter **`blinkvaani.in`** *(covers `www.blinkvaani.in` and subdomains)*, **or** select **URL prefix** and enter **`https://www.blinkvaani.in`**.
3. Copy the Google verification `TXT` value shown (starts with `google-site-verification=...`).
4. Open **Cloudflare Dashboard → `blinkvaani.in` → DNS → Records → Add record**:
   - **Type:** `TXT`
   - **Name:** `@` *(for `blinkvaani.in`)*
   - **Content:** paste your exact `google-site-verification=...` value
5. Click **Save**, return to Search Console, and click **Verify**.
   *(Optional URL-prefix alternative: set `BLINKVAANI_GSC_VERIFICATION=<token>` before running `npm run build` in Cloudflare/Render to emit `<meta name="google-site-verification" ... />` into HTML `<head>`.)*

### Step B — Submit Sitemap & Request Indexing
1. Once verified, open **Sitemaps** in Search Console.
2. Submit **`https://www.blinkvaani.in/sitemap.xml`** *(exact canonical URL; contains the 15 indexable public URLs with image extensions and excludes `/login`, `/guest`, `/dashboard`, `/caregiver`, `/admin`, `/api/*`)*. You can also verify **`https://www.blinkvaani.in/feed.xml`** (RSS 2.0) and **`https://www.blinkvaani.in/llms.txt`**. Apex `blinkvaani.in`, HTTP requests, `workers.dev`, and trailing slashes automatically return permanent `301` redirects to `https://www.blinkvaani.in`.
3. Open **URL Inspection**, enter key URLs one at a time, confirm **Live Test** passes, and click **Request Indexing**:
   - `https://www.blinkvaani.in/`
   - `https://www.blinkvaani.in/about`
   - `https://www.blinkvaani.in/features`
   - `https://www.blinkvaani.in/how-it-works`
   - `https://www.blinkvaani.in/research`
   - `https://www.blinkvaani.in/resources`
   - `https://www.blinkvaani.in/team`
   - `https://www.blinkvaani.in/faq`
4. Monitor **Pages (Indexing)**, **Enhancements / Structured Data**, **Performance (Clicks & Impressions)**, and **Core Web Vitals** over time. *(Note: Search Console verification and indexing requests make pages eligible for Google's crawl queue but do not guarantee indexing speed or search ranking positions.)*

---

## 2. Bing Webmaster Tools & Optional IndexNow

1. Open [Bing Webmaster Tools](https://www.bing.com/webmasters) and sign in.
2. Choose **Import from Google Search Console** *(fastest after Step 1)*, **or** add `https://www.blinkvaani.in` manually via DNS `CNAME`/`TXT` or `BLINKVAANI_BING_VERIFICATION`.
3. Under **Sitemaps**, submit **`https://www.blinkvaani.in/sitemap.xml`**.
4. **Optional IndexNow submissions** (only when genuinely adding or updating public pages):
   - Host your generated `<key>.txt` verification file at `https://www.blinkvaani.in/<key>.txt`.
   - Run locally against the built sitemap (automatically filters private/auth routes):
     ```powershell
     $env:BLINKVAANI_INDEXNOW_KEY = "<your-indexnow-key>"
     .\.blinkvaani-env\Scripts\python.exe scripts/submit_indexnow.py --dry-run
     .\.blinkvaani-env\Scripts\python.exe scripts/submit_indexnow.py
     ```

---

## 3. Optional Privacy-Conscious Web Analytics

Analytics remain **disabled** until explicitly configured:
- **Cloudflare Web Analytics (Recommended):** Set `BLINKVAANI_CF_ANALYTICS_TOKEN` on Render (`/api/info` exposes public token only).
- **Google Analytics 4:** Set `BLINKVAANI_GA4_ID` (`G-...`) on Render.
- Visitors on public pages see an explicit opt-in banner; `/guest`, `/dashboard`, `/caregiver`, and `/admin` never load analytics scripts, and camera frames, EAR readings, Morse drafts, message histories, and account emails are never transmitted.
