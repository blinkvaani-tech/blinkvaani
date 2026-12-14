# BlinkVaani AI — Security Architecture & Operational Policy

## 1. Camera & Biometric Privacy
- **Local Windows Desktop (`blinkvaani/vision.py`):** WebSocket `/api/camera` enforces strict loopback checks (`ws.client.host in {"127.0.0.1", "::1"}`, matching loopback `Origin` header, single-session `camera_lock`). Video frames are processed in memory and immediately discarded; no video files are archived during normal use.
- **Hosted Web Domain (`frontend/src/browser-vision.ts` & `frontend/functions/api/[[path]].ts`):**
  - The Cloudflare Pages proxy explicitly rejects remote WebSocket `/api/camera` requests (`403`).
  - Browser webcam mode (`getUserMedia` + MediaPipe Face Landmarker WASM) executes exclusively inside the visitor's browser memory without transmitting images or raw landmarks to cloud servers.

## 2. Authentication, Sessions & Access Control
- **Password Hashing:** Argon2id (`argon2-cffi`) with minimum 10-character passwords.
- **Session Cookies:** Cryptographically random 32-byte URL-safe tokens hashed with SHA-256 (`storage.digest`) before database storage; issued with `HttpOnly`, `SameSite=Strict`, and `Secure` over HTTPS / non-loopback domains.
- **CSRF & Origin Guard:** All mutating HTTP requests (`POST`, `PUT`, `DELETE`) require both the `X-BlinkVaani` custom header and `Origin` validation matching either the direct `Host` header or an explicitly configured production `BLINKVAANI_HOST` / `BLINKVAANI_SITE_URL` verified via `X-BlinkVaani-Proxy-Secret` (`hmac.compare_digest`).
- **Role Boundaries:** Three strictly isolated roles:
  - `user`: Own workspace, private messages, calibration, consent-controlled caregiver invitations, and research opt-in. Cannot self-assign `admin` (`422` at registration).
  - `caregiver`: Accepted deliveries and assistance acknowledgments only; zero access to private drafts or user cameras.
  - `admin`: Managed accounts, caregiver access policies, ML artifact activation with SHA-256 verification, anonymized aggregate analytics, audit logs, and database snapshots. Supports optional TOTP RFC-6238 multi-factor authentication (`python -m blinkvaani admin --totp`).

## 3. Data Isolation & Deletion Rights
- Registered users can export all authorized account records (`GET /api/account/export`, omitting password hashes and OTP secrets), delete individual/all history items, configure automatic message retention (`7`, `30`, `90` days), and permanently erase their account.
- Email notifications for assistance requests omit private message text (`blinkvaani/mail.py`).
- Exported CSV and Excel workbooks sanitize leading formula prefixes (`=`, `+`, `-`, `@`) to prevent spreadsheet formula injection.

## 4. Reporting Security Issues
Do not commit secrets (`.env`, API keys, database URLs, or participant CSVs) to Git. Rotate `BLINKVAANI_PROXY_SECRET`, `BLINKVAANI_RESEND_API_KEY`, `BLINKVAANI_POSTGRES_URL`, or administrator passwords immediately if exposure is suspected.
