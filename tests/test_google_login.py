import time
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from fastapi.testclient import TestClient

from blinkvaani import storage
from blinkvaani.api import app
from blinkvaani.google_login import CALLBACK


class GoogleFlowTests(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.enterContext(patch.object(storage, "DATA", Path(temp.name)))
        self.enterContext(
            patch(
                "blinkvaani.google_login.config",
                return_value=(
                    "test-client",
                    "test-secret",
                    "http://localhost" + CALLBACK,
                ),
            )
        )
        storage.init()
        self.c = self.enterContext(
            TestClient(
                app,
                base_url="http://localhost",
                headers={"x-blinkvaani": "1"},
                follow_redirects=False,
            )
        )
        with storage.db() as con:
            self.uid = con.execute(
                "INSERT INTO accounts(email,name,role,password,verified) VALUES('member@example.test','Member','user','test-only',1)"
            ).lastrowid
            con.execute(
                "INSERT INTO sessions VALUES(?,?,?)",
                (storage.digest("local-session"), self.uid, time.time() + 60),
            )
        self.c.cookies.set("blink_session", "local-session")

    def begin(self, link=False):
        r = self.c.post("/api/google/start", params={"link": str(link).lower()})
        self.assertEqual(r.status_code, 200, r.text)
        params = parse_qs(urlsplit(r.json()["url"]).query)
        self.assertEqual(params["code_challenge_method"], ["S256"])
        return params["state"][0], params["nonce"][0]

    def finish(self, state, nonce, **overrides):
        claims = {
            "sub": "test-sub",
            "email_verified": True,
            "email": "member@example.test",
            "nonce": nonce,
            **overrides,
        }
        with patch("blinkvaani.google_login.verified_claims", return_value=claims):
            return self.c.get(CALLBACK, params={"state": state, "code": "test-code"})

    def test_link_then_login_and_unlink(self):
        state, nonce = self.begin(link=True)
        self.assertEqual(self.finish(state, nonce).status_code, 303)
        self.assertEqual(self.finish(state, nonce).status_code, 400)
        self.c.cookies.clear()
        state, nonce = self.begin()
        self.assertEqual(self.finish(state, nonce).status_code, 303)
        self.assertEqual(self.c.get("/api/me").json()["id"], self.uid)
        self.assertEqual(self.c.post("/api/google/unlink").status_code, 200)
        state, nonce = self.begin()
        self.assertEqual(self.finish(state, nonce).status_code, 403)

    def test_nonce_browser_and_existing_identity_required(self):
        state, nonce = self.begin(link=True)
        self.assertEqual(self.finish(state, "wrong-nonce").status_code, 403)
        state, nonce = self.begin(link=True)
        self.c.cookies.clear()
        self.assertEqual(self.finish(state, nonce).status_code, 400)
        state, nonce = self.begin()
        self.assertEqual(self.finish(state, nonce).status_code, 403)

    def test_mismatched_email_and_suspended_account(self):
        state, nonce = self.begin(link=True)
        self.assertEqual(
            self.finish(state, nonce, email="other@example.test").status_code, 403
        )
        state, nonce = self.begin(link=True)
        with storage.db() as con:
            con.execute("UPDATE accounts SET active=0 WHERE id=?", (self.uid,))
        self.assertEqual(self.finish(state, nonce).status_code, 403)
