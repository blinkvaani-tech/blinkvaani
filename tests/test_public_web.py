"""Backend tests for public SEO routes, configurable hosting, and owner data export."""

import html
import json
import os
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from blinkvaani import storage
from blinkvaani.api import app, password_of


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
            ("/", "BlinkVaani AI – Eye Blink to Text, Voice and Morse Code Communication"),
            ("/about", "About Project | BlinkVaani AI"),
            ("/features", "Features | BlinkVaani AI"),
            ("/how-it-works", "How It Works | BlinkVaani AI"),
            ("/research", "Research & Technology | BlinkVaani AI"),
            ("/team", "Our Team | BlinkVaani AI"),
            ("/contact", "Contact | BlinkVaani AI"),
            ("/privacy", "Privacy & Terms | BlinkVaani AI"),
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
            self.assertIn("<noscript>", body)
            self.assertIn("Your Eyes. Your Voice." if path == "/" else "BlinkVaani", body)
            seen_titles.add(expected_title)
        self.assertEqual(len(seen_titles), 8)

        home = self.client.get("/").text
        self.assertIn('"@type": "Organization"', home)
        self.assertIn('"@type": "WebSite"', home)

        for private_path in ("/login", "/register", "/guest", "/forgot-password"):
            resp = self.client.get(private_path)
            self.assertEqual(resp.status_code, 200, private_path)
            self.assertIn('<meta name="robots" content="noindex, nofollow" />', resp.text)

    def test_robots_and_sitemap_exclude_private_routes(self):
        robots = self.client.get("/robots.txt")
        self.assertEqual(robots.status_code, 200)
        self.assertIn("Allow: /team", robots.text)
        self.assertIn("Disallow: /api/", robots.text)
        self.assertIn("Disallow: /guest", robots.text)
        self.assertIn("Sitemap: https://blinkvaani.in/sitemap.xml", robots.text)

        sitemap = self.client.get("/sitemap.xml")
        self.assertEqual(sitemap.status_code, 200)
        root = ET.fromstring(sitemap.text)
        ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        locs = [el.text for el in root.findall("s:url/s:loc", ns)]
        self.assertEqual(
            locs,
            [
                "https://blinkvaani.in/",
                "https://blinkvaani.in/about",
                "https://blinkvaani.in/features",
                "https://blinkvaani.in/how-it-works",
                "https://blinkvaani.in/research",
                "https://blinkvaani.in/team",
                "https://blinkvaani.in/contact",
                "https://blinkvaani.in/privacy",
            ],
        )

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


if __name__ == "__main__":
    unittest.main()
