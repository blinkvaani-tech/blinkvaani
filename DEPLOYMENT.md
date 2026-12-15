# BlinkVaani AI — Free Hybrid Cloud Deployment Guide (`https://www.blinkvaani.in`)

This guide documents deploying **BlinkVaani AI** using zero-monthly-cost free tiers within their published quotas, while keeping the local Windows Dlib application 100% functional.

---

## Architecture Overview (Hybrid ₹0 / $0 Monthly Hosting)

| Layer | Service | Role |
|---|---|---|
| **Frontend & Edge Proxy** | **Cloudflare Pages Free** | Serves prerendered SEO pages, React SPA (`app.js`), MediaPipe WASM binaries, and proxies `/api/*` same-origin via [frontend/functions/api/[[path]].ts](frontend/functions/api/[[path]].ts) |
| **Backend API** | **Render Free Web Service** | Runs FastAPI (`uvicorn blinkvaani.api:app`) using lightweight [cloud-requirements.txt](cloud-requirements.txt) & [render.yaml](render.yaml) |
| **Database** | **Neon PostgreSQL Free** | Permanent PostgreSQL storage (`BLINKVAANI_POSTGRES_URL`) so accounts, history, consented research trials, datasets, and portable models persist across Render restarts |
| **Browser Computer Vision** | **MediaPipe Face Landmarker** | Runs webcam capture (`getUserMedia`) and EAR detection inside the user's browser — video never touches remote servers |
| **Local Computer Vision** | **Windows Dlib + OpenCV** | Preserved locally via `start_project.bat` at `http://127.0.0.1:8765` |
| **Transactional Email** | **Resend Free HTTPS API** | Sends verification, password recovery, and caregiver alerts over HTTPS (`BLINKVAANI_RESEND_API_KEY`) since Render Free blocks outbound SMTP ports |
| **DNS & SSL** | **Cloudflare DNS** | Full HTTPS/SSL + DNS routing for `blinkvaani.in` and `www.blinkvaani.in` |

> **Free-Tier Limits:** Cloudflare Pages serves static pages continuously (25 MiB max per asset), while Render Free (512 MB RAM, 750 hours/month) sleeps after 15 minutes of inactivity (~30–50s cold-start wakeup). Neon Free includes generous free storage within compute quotas, and Resend Free covers up to 3,000 emails/month (100/day). Neither unlimited uptime nor clinical SLA guarantees are provided on free plans.

---

## Step 1 — Private GitHub Repository

1. Push this repository (configured with `.gitignore` so `.blinkvaani-env/`, `runtime/`, `.env`, `*.zip`, generated MediaPipe build files, and `shape_predictor_68_face_landmarks.dat` are excluded) to your GitHub repo (`https://github.com/blinkvaani-tech/blinkvaani.git`).
2. Confirm GitHub Actions CI passes under `.github/workflows/ci.yml`.

---

## Step 2 — Neon PostgreSQL Database

1. Open [Neon Console](https://console.neon.tech) and create a project named `blinkvaani` (PostgreSQL 16).
2. Copy the connection string (make sure `?sslmode=require` is included).
3. Before first launch, optionally run the migration & integration check locally against a disposable `blink_test_*` database:
   ```powershell
   $env:BLINKVAANI_TEST_POSTGRES_URL = "postgresql://USER:PASS@HOST/blink_test_ci?sslmode=require"
   .\.blinkvaani-env\Scripts\python.exe -m unittest discover -s tests -p test_postgres.py -v
   ```
4. Migrations `001` through `007` run automatically at backend startup (`storage.init()`).

---

## Step 3 — Resend Email Setup

1. Open [Resend](https://resend.com) and verify domain `blinkvaani.in` by adding its SPF/DKIM DNS records in Cloudflare DNS.
2. Create an API key and keep it ready (`BLINKVAANI_RESEND_API_KEY`).
3. Set sender address: `BLINKVAANI_FROM=BlinkVaani AI <notifications@blinkvaani.in>`.

---

## Step 4 — Render Backend Service (`blinkvaani-api`)

1. Open [Render Dashboard](https://dashboard.render.com) → **New +** → **Web Service** (or **Blueprint** using `render.yaml`) connected to your GitHub repo.
2. Configure:
   - **Service Name:** `blinkvaani-api`
   - **Runtime:** `Python` (`PYTHON_VERSION=3.13.3`)
   - **Instance Type:** `Free`
   - **Build Command:** `pip install -r cloud-requirements.txt`
   - **Start Command:** `uvicorn blinkvaani.api:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path:** `/api/health`
3. Configure **Environment Variables** in Render (see `.env.example`):
   - `BLINKVAANI_SITE_URL` = `https://blinkvaani.in`
   - `BLINKVAANI_HOST` = `blinkvaani.in,www.blinkvaani.in`
   - `BLINKVAANI_POSTGRES_URL` = *(Neon connection string)*
   - `BLINKVAANI_RESEND_API_KEY` = *(Resend API key)*
   - `BLINKVAANI_FROM` = `BlinkVaani AI <notifications@blinkvaani.in>`
   - `BLINKVAANI_PROXY_SECRET` = *(strong random secret — share with Cloudflare Pages)*
   - `BLINKVAANI_ADMIN_EMAIL` & `BLINKVAANI_ADMIN_PASSWORD` = *(initial Admin bootstrap credentials; at least 10 characters; applied once when zero admin rows exist)*
4. Deploy and copy your Render service URL (e.g., `https://blinkvaani-api.onrender.com`).

---

## Step 5 — Cloudflare Frontend (`blinkvaani`)

Cloudflare's dashboard supports **either** **Workers Builds (`Create an app`)** using `frontend/wrangler.jsonc` + `frontend/worker/index.ts`, **or** **Cloudflare Pages** using `frontend/functions/api/[[path]].ts`:

### Option A — Cloudflare Dashboard **"Create an app"** (Workers + Static Assets, default Git flow)
1. Open [Cloudflare Dashboard](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Import a repository** → `blinkvaani-tech/blinkvaani`.
2. Fill in the form fields (expand **Advanced settings** to set **Path**):
   - **Project name:** `blinkvaani`
   - **Build command:** `npm ci && npm run build`
   - **Deploy command:** `npx wrangler deploy`
   - **Preview command:** `npx wrangler preview`
   - **Path** *(under **Advanced settings**)*: `frontend` *(must be `frontend`, not `/`, so Cloudflare uses `frontend/package-lock.json` + `frontend/wrangler.jsonc` and skips root `requirements.txt`)*
3. Add variables under **Variables** (`Variable name` / `Variable value`):
   - `SKIP_DEPENDENCY_INSTALL` = `true`
   - `BLINKVAANI_BACKEND_URL` = `https://blinkvaani-api.onrender.com` *(your live Render URL, no trailing `/`)*
   - `BLINKVAANI_PROXY_SECRET` = *(optional; if set on Render, set the exact same value here)*
4. Click **Deploy**.

### Option B — Cloudflare **Pages** (or direct PowerShell deploy)
1. Under **Workers & Pages → Create application**, click **"Looking to deploy Pages? Get started"** → **Import an existing Git repository**.
2. Configure:
   - **Project name:** `blinkvaani`
   - **Production branch:** `main`
   - **Root directory:** `frontend` *(must be `frontend`, not blank/`/`)*
   - **Build command:** `npm ci && npm run build`
   - **Build output directory:** `public`
   *(During build, `esbuild` bundles `public/app.js`, and `scripts/build-pages.cjs` copies MediaPipe WASM files into `public/mediapipe/wasm/` under the 25 MiB per-asset limit, prerenders all SEO routes + `robots.txt` + `sitemap.xml` + `_headers` with `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, and includes `functions/api/[[path]].ts`.)*
3. Add **Environment Variables**: `SKIP_DEPENDENCY_INSTALL=true`, `BLINKVAANI_BACKEND_URL`, and *(if set on Render)* matching `BLINKVAANI_PROXY_SECRET`.
4. Deploy (or run directly from local PowerShell: `cd frontend && npm ci && npm run build && npx wrangler pages deploy public --project-name=blinkvaani`).
5. *(Note while testing `*.workers.dev` or `*.pages.dev` before connecting `blinkvaani.in`: include that Cloudflare preview hostname in Render's `BLINKVAANI_HOST` env var so same-origin proxied `POST` requests succeed.)*

---

## Step 6 — Custom Domain (`https://www.blinkvaani.in`) & Canonical Redirects

1. Add `blinkvaani.in` in Cloudflare and update the registrar's nameservers to the two Cloudflare nameservers (`desiree.ns.cloudflare.com` and `joaquin.ns.cloudflare.com`).
2. Under **Workers & Pages → `blinkvaani` → Settings → Domains & Routes**, attach **`www.blinkvaani.in`** (primary canonical domain) and **`blinkvaani.in`** (after deleting registrar parking `A` records).
3. Configure **Cloudflare Redirect Rules** (**Rules → Redirect Rules → Create rule**) at the domain level (rather than unsupported `_redirects` rules for hostnames) to enforce `301` redirects preserving paths & query strings to `https://www.blinkvaani.in`:
   - Rule 1 (HTTP & apex to canonical HTTPS `www`):  
     When `(http.host eq "blinkvaani.in") or (ssl eq false and http.host eq "www.blinkvaani.in")` → **Dynamic** `concat("https://www.blinkvaani.in", http.request.uri.path, len(http.request.uri.query) > 0 ? concat("?", http.request.uri.query) : "")` with Status **`301`**.
   - Rule 2 (Optional `pages.dev` preview host redirect): Redirect `blinkvaani.pages.dev` → `https://www.blinkvaani.in` (`301`). *(In addition, `frontend/worker/index.ts` handles `blinkvaani.in`, HTTP, and `blinkvaani.pages.dev` `301` redirects at the Worker edge cleanly.)*
4. Ensure **SSL/TLS → Overview** is set to **Full (strict)** (never Flexible).
5. In Render (`blinkvaani-api` → **Environment**), keep `BLINKVAANI_SITE_URL=https://www.blinkvaani.in` and `BLINKVAANI_HOST=www.blinkvaani.in,blinkvaani.in`.
6. Follow [SEARCH-CONSOLE-SETUP.md](SEARCH-CONSOLE-SETUP.md) to verify `blinkvaani.in` / `www.blinkvaani.in` and submit **`https://www.blinkvaani.in/sitemap.xml`**.

---

## ML Training Workflow (Cloud vs Local / Kaggle)

- Small authorized CSVs (`<= 2 MB`) and lightweight classifiers (`<= 1.5 MB`) persist inside Neon PostgreSQL (`ml_datasets` / `ml_models`).
- Larger training studies should be executed locally (`python -m blinkvaani.train ...`) or on **Kaggle Notebooks** using `notebooks/05_Model_Training.ipynb` through `08_Final_Model_Prediction.ipynb`.
- **Important:** MediaPipe Face Landmarker (browser camera) and Dlib 68-landmark predictor (Windows desktop) extract landmarks differently. Browser mode intentionally stays on independently calibrated browser timing rules unless a classifier is trained and validated specifically on MediaPipe features.

---

## Production Verification Checklist

- [ ] `https://www.blinkvaani.in/` loads cleanly with homepage hero, interactive Morse demo, team profiles, and footer (and `https://blinkvaani.in/` redirects `301` to `https://www.blinkvaani.in/`).
- [ ] `https://www.blinkvaani.in/sitemap.xml` lists all 15 canonical public routes and `/robots.txt` excludes `/api/`, while auth/guest/portal pages carry `noindex, nofollow` and `X-Robots-Tag`.
- [ ] Cold-start wake state shows graceful non-blocking banner while Guest manual Morse works immediately.
- [ ] Clicking **Try as Guest** opens `/guest`, allows manual Morse and browser MediaPipe webcam (`getUserMedia`) without login, and stores nothing on the server.
- [ ] Registering a user delivers a verification code via **Resend**, signing in redirects to `/#Dashboard`, and saving messages/calibration persists across sign-out/sign-in in Neon PostgreSQL.
- [ ] Connected Caregiver acknowledges help requests without viewing private user drafts.
- [ ] Admin logs in cleanly with bootstrap credentials, views 15 admin modules, tests `/api/admin/analytics/overview`, and exports JSON/CSV/Excel reports.
- [ ] Local Windows `start_project.bat` / `stop_project.bat` still operates with Dlib + OpenCV at `http://127.0.0.1:8765`.
