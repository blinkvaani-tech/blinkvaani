# BlinkVaani AI — Free Hybrid Cloud Deployment Guide (`https://blinkvaani.in`)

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

## Step 5 — Cloudflare Pages Frontend (`blinkvaani`)

1. Open [Cloudflare Dashboard](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → choose **Pages** (*"Looking to deploy Pages? Get started"* — do **not** use the Worker flow) → **Import an existing Git repository**.
2. Set build configuration carefully so Cloudflare skips Python/`dlib` completely and installs inside `frontend/`:
   - **Project name:** `blinkvaani`
   - **Production branch:** `main`
   - **Root directory:** `frontend` *(must be `frontend`, not blank/`/`, so Cloudflare uses `frontend/package-lock.json` + `frontend/functions/api/[[path]].ts` and never compiles root `requirements.txt`)*
   - **Build command:** `npm ci && npm run build`
   - **Build output directory:** `public`
   *(During build, `esbuild` bundles `public/app.js`, and `scripts/build-pages.cjs` copies MediaPipe WASM files into `public/mediapipe/wasm/` under the 25 MiB per-asset limit, prerenders all SEO routes + `robots.txt` + `sitemap.xml` + `_headers` with `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, and includes `functions/api/[[path]].ts`.)*
3. Add Cloudflare Pages **Environment Variables** (Production & Preview):
   - `SKIP_DEPENDENCY_INSTALL` = `true` *(prevents Cloudflare auto-dependency detection from running `pip install -r requirements.txt` before `npm ci && npm run build`)*
   - `BLINKVAANI_BACKEND_URL` = `https://blinkvaani-api.onrender.com` *(no trailing `/`)*
   - `BLINKVAANI_PROXY_SECRET` = *(exact same random secret configured on Render)*
4. Deploy the Pages project (or push `frontend/` directly via `cd frontend && npm ci && npm run build && npx wrangler pages deploy public --project-name=blinkvaani`).
5. *(Note while testing `*.pages.dev` before connecting `blinkvaani.in`: include your `<project>.pages.dev` hostname in Render's `BLINKVAANI_HOST` env var so same-origin proxied `POST` requests succeed.)*

---

## Step 6 — Custom Domain (`blinkvaani.in`) & DNS Routing

1. Add `blinkvaani.in` in Cloudflare and update the registrar's nameservers to the two Cloudflare nameservers.
2. Under **Workers & Pages → blinkvaani → Custom domains**, add `blinkvaani.in` (and optionally redirect `www.blinkvaani.in` → `https://blinkvaani.in` via Cloudflare Redirect Rules).
3. Cloudflare handles automatic TLS/HTTPS (`Full` or `Full (strict)` SSL/TLS).
4. Submit `https://blinkvaani.in/sitemap.xml` in Google Search Console once DNS propagates.

---

## ML Training Workflow (Cloud vs Local / Kaggle)

- Small authorized CSVs (`<= 2 MB`) and lightweight classifiers (`<= 1.5 MB`) persist inside Neon PostgreSQL (`ml_datasets` / `ml_models`).
- Larger training studies should be executed locally (`python -m blinkvaani.train ...`) or on **Kaggle Notebooks** using `notebooks/05_Model_Training.ipynb` through `08_Final_Model_Prediction.ipynb`.
- **Important:** MediaPipe Face Landmarker (browser camera) and Dlib 68-landmark predictor (Windows desktop) extract landmarks differently. Browser mode intentionally stays on independently calibrated browser timing rules unless a classifier is trained and validated specifically on MediaPipe features.

---

## Production Verification Checklist

- [ ] `https://blinkvaani.in/` loads cleanly with homepage hero, interactive Morse demo, team profiles, and footer.
- [ ] `https://blinkvaani.in/sitemap.xml` and `/robots.txt` list only the 7 public routes and exclude `/guest`, `/login`, and `/api/`.
- [ ] Cold-start wake state shows graceful non-blocking banner while Guest manual Morse works immediately.
- [ ] Clicking **Try as Guest** opens `/guest`, allows manual Morse and browser MediaPipe webcam (`getUserMedia`) without login, and stores nothing on the server.
- [ ] Registering a user delivers a verification code via **Resend**, signing in redirects to `/#Dashboard`, and saving messages/calibration persists across sign-out/sign-in in Neon PostgreSQL.
- [ ] Connected Caregiver acknowledges help requests without viewing private user drafts.
- [ ] Admin logs in cleanly with bootstrap credentials, views 15 admin modules, tests `/api/admin/analytics/overview`, and exports JSON/CSV/Excel reports.
- [ ] Local Windows `start_project.bat` / `stop_project.bat` still operates with Dlib + OpenCV at `http://127.0.0.1:8765`.
