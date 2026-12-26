"""Backend tests for public SEO routes, configurable hosting, and owner data export."""

import html
import json
import os
import shutil
import tempfile
import unittest
import uuid
import xml.etree.ElementTree as ET
from pathlib import Path
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient

from blinkvaani import storage
from blinkvaani.api import app, bootstrap_admin, password_of


class PublicWebAndHostingTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.enterContext(patch.object(storage, "DATA", Path(self.temp.name)))
        self.enterContext(
            patch.dict(
                os.environ,
                {
                    "BLINKVAANI_SITE_URL": "https://blinkvaani.in",
                    "BLINKVAANI_HOST": "blinkvaani.in,www.blinkvaani.in",
                },
            )
        )
        storage.init()
        self.client = self.enterContext(
            TestClient(app, base_url="http://localhost", headers={"X-BlinkVaani": "1"})
        )

    def test_public_routes_seo_metadata_and_noindex_pages(self):
        public_paths = [
            ("/", "BlinkVaani AI – Eye Blink to Text & Voice Communication"),
            ("/about", "About BlinkVaani AI | Eye-Blink Communication Project"),
            ("/features", "Eye-Blink Communication Features | BlinkVaani AI"),
            ("/how-it-works", "How Eye-Blink Morse Code Communication Works | BlinkVaani AI"),
            ("/research", "Machine Learning & Eye-Blink Research | BlinkVaani AI"),
            ("/resources", "Eye-Blink Communication Guides & Resources | BlinkVaani AI"),
            (
                "/resources/how-eye-blink-communication-works",
                "How Eye-Blink Communication Works | BlinkVaani AI Guide",
            ),
            (
                "/resources/eye-aspect-ratio-explained",
                "Eye Aspect Ratio (EAR) Blink Detection Explained | BlinkVaani AI",
            ),
            (
                "/resources/morse-code-for-eye-blinks",
                "Morse Code Eye-Blink Communication Guide | BlinkVaani AI",
            ),
            (
                "/resources/mediapipe-vs-dlib-eye-tracking",
                "MediaPipe vs Dlib Eye-Blink Detection | BlinkVaani AI",
            ),
            (
                "/resources/privacy-in-browser-computer-vision",
                "Privacy in Browser Eye-Blink Computer Vision | BlinkVaani AI",
            ),
            ("/team", "Meet Our Team & Project Guide | BlinkVaani AI"),
            ("/faq", "Eye-Blink Communication FAQ | BlinkVaani AI"),
            ("/contact", "Contact BlinkVaani AI | Feedback & Project Inquiries"),
            ("/privacy", "Privacy Policy, Consent & Terms | BlinkVaani AI"),
        ]
        seen_titles = set()
        for path, expected_title in public_paths:
            resp = self.client.get(path)
            self.assertEqual(resp.status_code, 200, path)
            body = resp.text
            self.assertIn(f"<title>{html.escape(expected_title)}</title>", body)
            self.assertIn('<meta name="robots" content="index, follow" />', body)
            self.assertIn(f'<link rel="canonical" href="https://blinkvaani.in{path}" />', body)
            self.assertIn('<meta name="description"', body)
            self.assertIn('<meta property="og:title"', body)
            self.assertIn('<meta property="og:image" content="https://blinkvaani.in/og-image.png"', body)
            self.assertIn("<h1>", body)
            seen_titles.add(expected_title)
        self.assertEqual(len(seen_titles), 15)

        home = self.client.get("/").text
        self.assertIn('"@type": "Organization"', home)
        self.assertIn('"@type": "WebSite"', home)
        self.assertIn('"@type": "SoftwareApplication"', home)
        self.assertIn("AI-Powered Eye-Blink Communication", home)

        faq = self.client.get("/faq").text
        self.assertIn('"@type": "FAQPage"', faq)

        article = self.client.get("/resources/eye-aspect-ratio-explained").text
        self.assertIn('"@type": "Article"', article)

        how_to = self.client.get("/how-it-works").text
        self.assertIn('"@type": "HowTo"', how_to)

        research = self.client.get("/research").text
        self.assertIn('"@type": "ScholarlyArticle"', research)

        team = self.client.get("/team").text
        self.assertIn("Bhumika Vilas Chavan", team)
        self.assertIn("Trupti Vitthal Jadhav", team)

        not_found = self.client.get("/unknown-missing-seo-route")
        self.assertEqual(not_found.status_code, 404)
        self.assertEqual(not_found.headers.get("x-robots-tag"), "noindex, nofollow")
        self.assertIn("noindex, nofollow", not_found.text)

        for private_path in ("/login", "/register", "/guest", "/forgot-password", "/dashboard", "/caregiver", "/admin"):
            resp = self.client.get(private_path)
            self.assertEqual(resp.status_code, 200, private_path)
            self.assertIn('<meta name="robots" content="noindex, nofollow" />', resp.text)
            self.assertEqual(resp.headers.get("x-robots-tag"), "noindex, nofollow")

    def test_robots_and_sitemap_exclude_private_routes(self):
        robots = self.client.get("/robots.txt")
        self.assertEqual(robots.status_code, 200)
        self.assertIn("Allow: /", robots.text)
        self.assertIn("Disallow: /api/", robots.text)
        self.assertNotIn("Disallow: /login", robots.text)
        self.assertIn("Sitemap: https://blinkvaani.in/sitemap.xml", robots.text)

        sitemap = self.client.get("/sitemap.xml")
        self.assertEqual(sitemap.status_code, 200)
        self.assertIn("<image:loc>https://blinkvaani.in/og-image.png</image:loc>", sitemap.text)
        root = ET.fromstring(sitemap.text)
        ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        locs = [el.text for el in root.findall("s:url/s:loc", ns)]
        self.assertEqual(len(locs), 15)
        self.assertIn("https://blinkvaani.in/", locs)
        self.assertIn("https://blinkvaani.in/research", locs)
        self.assertIn("https://blinkvaani.in/resources", locs)
        self.assertIn("https://blinkvaani.in/faq", locs)
        for excluded in ("/login", "/register", "/guest", "/dashboard", "/caregiver", "/admin", "/api"):
            self.assertFalse(any(excluded in u for u in locs), excluded)

        feed = self.client.get("/feed.xml")
        self.assertEqual(feed.status_code, 200)
        self.assertIn("<rss version=\"2.0\"", feed.text)

        llms = self.client.get("/llms.txt")
        self.assertEqual(llms.status_code, 200)
        self.assertIn("BlinkVaani AI", llms.text)

    def test_configured_domain_host_and_origin_enforcement(self):
        ok = self.client.get("/api/info", headers={"Host": "blinkvaani.in"})
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.json()["site_url"], "https://blinkvaani.in")

        www_ok = self.client.get("/api/info", headers={"Host": "www.blinkvaani.in"})
        self.assertEqual(www_ok.status_code, 200)

        denied = self.client.get("/api/info", headers={"Host": "untrusted.example"})
        self.assertEqual(denied.status_code, 400)

    def test_account_export_is_owner_scoped_and_excludes_secrets(self):
        self.assertEqual(self.client.get("/api/account/export").status_code, 401)
        with storage.db() as con:
            u1 = con.execute(
                "INSERT INTO accounts(email,name,role,password,verified,otp_secret) VALUES('u1@example.test','User One','user',?,1,'SECRETBASE32')",
                (password_of("password-one-123"),),
            ).lastrowid
            u2 = con.execute(
                "INSERT INTO accounts(email,name,role,password,verified) VALUES('u2@example.test','User Two','user',?,1)",
                (password_of("password-two-123"),),
            ).lastrowid
            con.execute("INSERT INTO messages(owner,body,at) VALUES(?,'User1 private',100)", (u1,))
            con.execute("INSERT INTO messages(owner,body,at) VALUES(?,'User2 secret',100)", (u2,))

        self.assertEqual(
            self.client.post(
                "/api/auth/login",
                json={"email": "u1@example.test", "password": "password-one-123"},
            ).status_code,
            200,
        )
        export = self.client.get("/api/account/export")
        self.assertEqual(export.status_code, 200)
        data = json.loads(export.content)
        self.assertEqual(data["account"]["email"], "u1@example.test")
        self.assertNotIn("password", data["account"])
        self.assertNotIn("otp_secret", data["account"])
        self.assertEqual([m["body"] for m in data["messages"]], ["User1 private"])

    def test_resend_email_delivery_and_caregiver_alert(self):
        fake_response = Mock(status_code=200)
        fake_response.raise_for_status = Mock()
        with (
            patch.dict(
                os.environ,
                {
                    "BLINKVAANI_RESEND_API_KEY": "re_test_key",
                    "BLINKVAANI_FROM": "BlinkVaani AI <notifications@blinkvaani.in>",
                    "BLINKVAANI_LOCAL_MAIL": "0",
                },
            ),
            patch("blinkvaani.mail.httpx.post", return_value=fake_response) as post_mock,
        ):
            r = self.client.post(
                "/api/auth/register",
                json={
                    "email": "cloud@example.test",
                    "name": "Cloud User",
                    "password": "cloud-password-123",
                    "role": "user",
                },
            )
            self.assertEqual(r.status_code, 200, r.text)
            self.assertEqual(post_mock.call_count, 1)
            self.assertEqual(post_mock.call_args.args[0], "https://api.resend.com/emails")
            self.assertEqual(post_mock.call_args.kwargs["json"]["to"], ["cloud@example.test"])

        # Placeholder values or whitespace-only values must not mark Resend as configured
        with patch.dict(
            os.environ,
            {
                "BLINKVAANI_RESEND_API_KEY": " re_replace_with_api_key ",
                "BLINKVAANI_FROM": "BlinkVaani AI <notifications@blinkvaani.in>",
                "BLINKVAANI_SMTP": "",
            },
        ):
            from blinkvaani.mail import resend_ready

            self.assertFalse(resend_ready())

        with (
            patch.dict(
                os.environ,
                {
                    "BLINKVAANI_RESEND_API_KEY": ' "re_trimmed_key" \n',
                    "BLINKVAANI_FROM": ' "BlinkVaani AI <notifications@blinkvaani.in>" ',
                },
            ),
            patch("blinkvaani.mail.httpx.post", return_value=fake_response) as clean_post,
        ):
            from blinkvaani.mail import deliver_resend, resend_ready

            self.assertTrue(resend_ready())
            deliver_resend("user@example.test", "Test", "Body")
            self.assertEqual(
                clean_post.call_args.kwargs["headers"]["Authorization"],
                "Bearer re_trimmed_key",
            )
            self.assertEqual(
                clean_post.call_args.kwargs["json"]["from"],
                "BlinkVaani AI <notifications@blinkvaani.in>",
            )

    def test_proxied_origin_secret_and_bootstrap_admin(self):
        with patch.dict(
            os.environ,
            {
                "BLINKVAANI_SITE_URL": "https://blinkvaani.in",
                "BLINKVAANI_HOST": "blinkvaani.in,www.blinkvaani.in",
                "RENDER_EXTERNAL_HOSTNAME": "blinkvaani-api.onrender.com",
                "BLINKVAANI_PROXY_SECRET": "top-secret-proxy-token",
                "BLINKVAANI_ADMIN_EMAIL": "boot-admin@blinkvaani.in",
                "BLINKVAANI_ADMIN_PASSWORD": "bootstrap-admin-pw",
            },
        ):
            bootstrap_admin()
            bootstrap_admin()
            with storage.db() as con:
                admins = con.execute("SELECT email FROM accounts WHERE role='admin'").fetchall()
                self.assertEqual([a["email"] for a in admins], ["boot-admin@blinkvaani.in"])

            headers_render = {
                "Host": "blinkvaani-api.onrender.com",
                "Origin": "https://blinkvaani.in",
                "X-BlinkVaani": "1",
            }
            denied_no_secret = self.client.post("/api/contact", json={"text": "hi"}, headers=headers_render)
            self.assertEqual(denied_no_secret.status_code, 403)

            denied_evil = self.client.post(
                "/api/contact",
                json={"text": "hi"},
                headers={
                    "Host": "blinkvaani-api.onrender.com",
                    "Origin": "https://evil.example",
                    "X-BlinkVaani": "1",
                    "X-BlinkVaani-Proxy-Secret": "top-secret-proxy-token",
                },
            )
            self.assertEqual(denied_evil.status_code, 403)

            ok = self.client.post(
                "/api/contact",
                json={"text": "proxied feedback"},
                headers={**headers_render, "X-BlinkVaani-Proxy-Secret": "top-secret-proxy-token"},
            )
            self.assertEqual(ok.status_code, 200, ok.text)

        # Verify scheme-prefixed BLINKVAANI_HOST still normalizes cleanly for /api/auth/login
        with patch.dict(
            os.environ,
            {
                "BLINKVAANI_SITE_URL": "https://blinkvaani.in",
                "BLINKVAANI_HOST": "https://blinkvaani.in, https://www.blinkvaani.in/",
                "RENDER_EXTERNAL_HOSTNAME": "blinkvaani-api.onrender.com",
                "BLINKVAANI_PROXY_SECRET": "",
            },
        ):
            res = self.client.post(
                "/api/auth/login",
                json={"email": "nobody@blinkvaani.in", "password": "wrong-password-123"},
                headers={"Host": "blinkvaani-api.onrender.com", "Origin": "https://blinkvaani.in", "X-BlinkVaani": "1"},
            )
            self.assertEqual(res.status_code, 401, res.text)
            info_health = self.client.get("/api/health").json()
            self.assertFalse(info_health["proxy_secret_required"])
            self.assertIn("blinkvaani.in", info_health["configured_hosts"])

    def test_ml_db_persistence_after_ephemeral_disk_wipe(self):
        with storage.db() as con:
            con.execute(
                "INSERT INTO accounts(email,name,role,password,verified) VALUES('mladmin@example.test','Admin','admin',?,1)",
                (password_of("ml-admin-password-1"),),
            )
        self.assertEqual(
            self.client.post(
                "/api/auth/login",
                json={"email": "mladmin@example.test", "password": "ml-admin-password-1"},
            ).status_code,
            200,
        )
        lines = ["participant,label,duration,min_ratio,mean_ratio,short_threshold,long_threshold"]
        for p in ("P1", "P2", "P3"):
            for lbl, dur in (("natural", 0.1), ("short", 0.35), ("long", 0.85)):
                for s in (0.0, 0.01, 0.02):
                    lines.append(f"{p},{lbl},{dur + s},0.08,0.1,0.2,0.65")
        up = self.client.post(
            "/api/admin/ml/datasets",
            json={"name": "Cloud Study", "content": "\n".join(lines), "authorized": True},
        )
        self.assertEqual(up.status_code, 200, up.text)
        ds_id = up.json()["id"]

        trained = self.client.post(
            "/api/admin/ml/train",
            json={"datasets": [ds_id], "algorithm": "Decision Tree", "test_percent": 20},
        )
        self.assertEqual(trained.status_code, 200, trained.text)
        version = trained.json()["version"]

        # Simulate Render container disk wipe
        shutil.rmtree(Path(self.temp.name) / "datasets", ignore_errors=True)
        shutil.rmtree(Path(self.temp.name) / "models", ignore_errors=True)
        (Path(self.temp.name) / "metrics.json").unlink(missing_ok=True)

        library = self.client.get("/api/admin/ml")
        self.assertEqual(library.status_code, 200)
        self.assertEqual([d["id"] for d in library.json()["datasets"]], [ds_id])
        self.assertEqual([v["version"] for v in library.json()["versions"]], [version])

        admin_portal_before = self.client.get("/api/portal")
        self.assertEqual(admin_portal_before.status_code, 200)
        self.assertEqual(admin_portal_before.json()["versions"], [version])
        self.assertIsNone(admin_portal_before.json()["metrics"])

        act = self.client.post(
            "/api/admin/ml/activate",
            json={"version": version, "expected_active": None},
        )
        self.assertEqual(act.status_code, 200, act.text)
        self.assertEqual(act.json()["active"], version)
        self.assertTrue((Path(self.temp.name) / "models" / version / "classifier.joblib").is_file())

        # Wipe ephemeral disk again after activation and confirm /api/portal hydrates from DB
        shutil.rmtree(Path(self.temp.name) / "models", ignore_errors=True)
        (Path(self.temp.name) / "metrics.json").unlink(missing_ok=True)
        admin_portal_after = self.client.get("/api/portal")
        self.assertEqual(admin_portal_after.status_code, 200)
        self.assertEqual(admin_portal_after.json()["versions"], [version])
        self.assertEqual(admin_portal_after.json()["metrics"]["version"], version)
        with storage.db() as con:
            con.execute(
                "INSERT INTO accounts(email,name,role,password,verified) VALUES('mluser@example.test','User','user',?,1)",
                (password_of("ml-user-password-1"),),
            )
        self.assertEqual(
            self.client.post(
                "/api/auth/login",
                json={"email": "mluser@example.test", "password": "ml-user-password-1"},
            ).status_code,
            200,
        )
        user_portal_after = self.client.get("/api/portal")
        self.assertEqual(user_portal_after.status_code, 200)
        self.assertEqual(
            user_portal_after.json()["model"], admin_portal_after.json()["metrics"]["selected"]
        )
        self.assertEqual(uuid.UUID(bytes=uuid.uuid4().bytes).version, 4)

    def test_cloudflare_pages_deployment_config_and_camera_headers(self):
        health = self.client.get("/api/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(
            health.headers.get("permissions-policy"),
            "camera=(self), microphone=(), geolocation=()",
        )

        root = storage.ROOT
        gitignore = (root / ".gitignore").read_text(encoding="utf8")
        self.assertNotIn("package-lock.json", gitignore)

        lock_path = root / "frontend" / "package-lock.json"
        self.assertTrue(lock_path.is_file())
        lock_data = json.loads(lock_path.read_text(encoding="utf8"))
        self.assertGreaterEqual(lock_data.get("lockfileVersion", 0), 3)
        self.assertIn("@mediapipe/tasks-vision", lock_data["packages"][""]["dependencies"])

        proxy_path = root / "frontend" / "functions" / "api" / "[[path]].ts"
        self.assertTrue(proxy_path.is_file())
        proxy_src = proxy_path.read_text(encoding="utf8")
        self.assertIn("export async function onRequest", proxy_src)
        self.assertIn("/api/camera", proxy_src)
        self.assertIn("BLINKVAANI_BACKEND_URL", proxy_src)
        self.assertIn("BLINKVAANI_PROXY_SECRET", proxy_src)

        wrangler_cfg = json.loads((root / "frontend" / "wrangler.jsonc").read_text(encoding="utf8"))
        self.assertEqual(wrangler_cfg["main"], "worker/index.ts")
        self.assertEqual(wrangler_cfg["assets"]["directory"], "./public")
        self.assertIn("/api/*", wrangler_cfg["assets"]["run_worker_first"])
        worker_src = (root / "frontend" / "worker" / "index.ts").read_text(encoding="utf8")
        self.assertIn("onRequest", worker_src)
        self.assertIn("ASSETS.fetch", worker_src)

        build_script = (root / "frontend" / "scripts" / "build-pages.cjs").read_text(encoding="utf8")
        self.assertIn("Permissions-Policy: camera=(self), microphone=(), geolocation=()", build_script)

        deploy_doc = (root / "DEPLOYMENT.md").read_text(encoding="utf8")
        for expected in (
            "**Root directory:** `frontend`",
            "**Path** *(under **Advanced settings**)*: `frontend`",
            "**Production branch:** `main`",
            "**Build command:** `npm ci && npm run build`",
            "**Deploy command:** `npx wrangler deploy`",
            "**Build output directory:** `public`",
            "SKIP_DEPENDENCY_INSTALL",
        ):
            self.assertIn(expected, deploy_doc)

        headers_path = root / "frontend" / "public" / "_headers"
        if headers_path.is_file():
            self.assertIn(
                "Permissions-Policy: camera=(self), microphone=(), geolocation=()",
                headers_path.read_text(encoding="utf8"),
            )
            wasm_dir = root / "frontend" / "public" / "mediapipe" / "wasm"
            for name in (
                "vision_wasm_internal.js",
                "vision_wasm_internal.wasm",
                "vision_wasm_module_internal.js",
                "vision_wasm_module_internal.wasm",
            ):
                asset = wasm_dir / name
                self.assertTrue(asset.is_file(), name)
                self.assertLess(asset.stat().st_size, 25 * 1024 * 1024, name)

    def test_bootstrap_admin_handles_existing_non_admin_user(self):
        with storage.db() as con:
            con.execute(
                "INSERT INTO accounts(email,name,role,password,verified) VALUES('existing-user@blinkvaani.in','Existing User','user',?,1)",
                (password_of("existing-user-password-1"),),
            )
        with patch.dict(
            os.environ,
            {
                "BLINKVAANI_ADMIN_EMAIL": "Existing-User@BlinkVaani.in",
                "BLINKVAANI_ADMIN_PASSWORD": "bootstrap-admin-pw",
            },
        ):
            bootstrap_admin()
            with storage.db() as con:
                rows = con.execute(
                    "SELECT email, role FROM accounts WHERE email='existing-user@blinkvaani.in'"
                ).fetchall()
                self.assertEqual(len(rows), 1)


if __name__ == "__main__":
    unittest.main()
