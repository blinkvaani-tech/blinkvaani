import csv
import io
import os
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

import cv2
from fastapi.testclient import TestClient

from blinkvaani import storage
from blinkvaani.api import app
from blinkvaani.engine import Calibration, EyeEvents, eye_measurement
from blinkvaani.train import train
from blinkvaani.vision import landmarks


class DetectionTests(unittest.TestCase):
    def test_landmark_measurement(self):
        gray = cv2.imread(str(storage.ROOT / "sample/astronaut.jpg"), 0)
        self.assertTrue(0.1 < eye_measurement(gray[:250, 100:350], *landmarks()) < 0.6)
        self.assertIsNone(eye_measurement(gray[:50, :50], *landmarks()))

    def test_blinks(self):
        for n, expected in [
            (2, "natural"),
            (5, "short"),
            (16, "long"),
            (40, "command"),
            (125, "uncertain"),
        ]:
            e = EyeEvents()
            e.update(0.3, 0)
            for i in range(n):
                self.assertIsNone(e.update(0.1, 0.05 * (i + 1)))
            self.assertEqual(e.update(0.3, 0.05 * (n + 1))["kind"], expected)

    def test_loss_and_stall(self):
        e = EyeEvents()
        for value, t in [
            (0.3, 0),
            (0.1, 0.1),
            (None, 0.2),
            (0.1, 0.3),
            (0.3, 0.4),
            (0.1, 0.5),
            (0.3, 1.2),
        ]:
            self.assertIsNone(e.update(value, t))
        with self.assertRaises(ValueError):
            Calibration.parse({"short": 0.8, "long": 0.5})

    def test_research_pipeline(self):
        with tempfile.TemporaryDirectory() as d:
            folder = Path(d)
            f = folder / "synthetic.csv"
            with f.open("w", newline="") as out:
                w = csv.writer(out)
                w.writerow(
                    [
                        "participant",
                        "label",
                        "duration",
                        "min_ratio",
                        "mean_ratio",
                        "short_threshold",
                        "long_threshold",
                    ]
                )
                for person in ("fixture1", "fixture2", "fixture3"):
                    for k, duration in [
                        ("natural", 0.1),
                        ("short", 0.35),
                        ("long", 0.85),
                    ]:
                        for shift in (0, 0.01, 0.02):
                            w.writerow(
                                [person, k, duration + shift, 0.08, 0.1, 0.2, 0.65]
                            )
            report = train([f], folder)
            self.assertEqual(report["events"], 27)
            self.assertEqual(report["participants"], 3)
            self.assertTrue(
                (folder / "models" / report["version"] / "classifier.joblib").is_file()
            )


class PortalTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        for ctx in (
            patch.object(storage, "DATA", Path(self.temp.name)),
            patch.dict(os.environ, {"BLINKVAANI_LOCAL_MAIL": "1"}),
        ):
            ctx.start()
            self.addCleanup(ctx.stop)
        storage.init()
        self.user = self.client()

    def client(self):
        c = TestClient(app, base_url="http://localhost", headers={"x-blinkvaani": "1"})
        self.addCleanup(c.close)
        return c

    def signup(self, c, name, role):
        p = {
            "email": name + "@example.test",
            "name": name,
            "password": "example-pass-123",
            "role": role,
        }
        with redirect_stdout(io.StringIO()) as out:
            r = c.post("/api/auth/register", json=p)
        self.assertEqual(r.status_code, 200, r.text)
        code = out.getvalue().strip().split()[-1]
        self.assertEqual(
            c.post("/api/auth/verify", json={**p, "code": code}).status_code, 200
        )
        self.assertEqual(
            c.post("/api/auth/verify", json={**p, "code": code}).status_code, 400
        )
        return c.post("/api/auth/login", json=p).json()["id"]

    def test_share_revoke_and_ack(self):
        c, other = self.client(), self.client()
        owner = self.signup(self.user, "user", "user")
        carer = self.signup(c, "care", "caregiver")
        self.signup(other, "other", "caregiver")

        def act(client, action, **data):
            return client.post("/api/action/" + action, json=data)

        act(self.user, "save", text="Private")
        self.assertEqual(
            act(self.user, "share", text="Hi", target=carer).status_code, 403
        )
        act(self.user, "invite", value="care@example.test")
        act(c, "accept", target=owner)
        self.assertEqual(act(self.user, "help", target=carer).status_code, 200)
        data = c.get("/api/portal").json()
        self.assertNotIn("messages", data)
        self.assertEqual(other.get("/api/portal").json()["deliveries"], [])
        act(c, "ack", target=data["deliveries"][0]["id"])
        self.assertEqual(self.user.get("/api/portal").json()["deliveries"][0]["ack"], 1)
        act(self.user, "remove-link", target=carer)
        self.assertEqual(c.get("/api/portal").json()["deliveries"], [])
        self.assertEqual(
            act(self.user, "share", target=carer, text="hi").status_code, 403
        )
        self.assertEqual(act(c, "account-status", target=owner).status_code, 403)

    def test_admin_exports_and_suspension(self):
        from openpyxl import load_workbook

        from blinkvaani.api import password_of

        uid = self.signup(self.user, "member", "user")
        admin = self.client()
        with storage.db() as con:
            con.execute(
                "INSERT INTO accounts(email,name,role,password,verified) VALUES(?,?,'admin',?,1)",
                ("admin@example.test", "Admin", password_of("administrator-pw")),
            )
        self.assertEqual(
            admin.post(
                "/api/auth/login",
                json={"email": "admin@example.test", "password": "administrator-pw"},
            ).status_code,
            200,
        )
        self.assertEqual(
            admin.post(
                "/api/action/account-status", json={"target": uid, "value": "disable"}
            ).status_code,
            200,
        )
        self.assertEqual(self.user.get("/api/me").status_code, 401)
        self.assertEqual(admin.get("/api/portal").json()["totals"]["messages"], 0)
        data = admin.get("/api/reports/audit.xlsx")
        self.assertEqual(
            load_workbook(io.BytesIO(data.content)).active["B1"].value, "Event"
        )

    def test_camera_socket(self):
        from blinkvaani import vision

        with patch.object(vision, "Camera") as factory:
            camera = factory.return_value
            camera.frame.return_value = {
                "eye": 0.3,
                "closed": False,
                "preview": "",
                "event": None,
            }
            with TestClient(
                app, base_url="http://localhost", client=("127.0.0.1", 1234)
            ) as browser, browser.websocket_connect(
                "ws://localhost/api/camera", headers={"origin": "http://localhost"}
            ) as stream:
                stream.send_json({"index": 0, "calibration": {}})
                self.assertEqual(stream.receive_json()["eye"], 0.3)
            camera.cap.release.assert_called_once()

    def test_reset_revokes_session(self):
        self.signup(self.user, "u", "user")
        with redirect_stdout(io.StringIO()) as out:
            self.user.post("/api/auth/forgot", json={"email": "u@example.test"})
        code = out.getvalue().strip().split()[-1]
        self.assertRegex(code, r"^\d{6}$")
        wrong_otp = "000000" if code != "000000" else "111111"
        for remaining in range(4, 0, -1):
            fail = self.user.post(
                "/api/auth/reset",
                json={
                    "email": "u@example.test",
                    "password": "changed-pw-456",
                    "code": wrong_otp,
                },
            )
            self.assertEqual(fail.status_code, 400)
            self.assertIn(f"{remaining} attempt", fail.json()["detail"])
        exhausted = self.user.post(
            "/api/auth/reset",
            json={
                "email": "u@example.test",
                "password": "changed-pw-456",
                "code": wrong_otp,
            },
        )
        self.assertEqual(exhausted.status_code, 400)
        self.assertIn("Too many", exhausted.json()["detail"])
        # Even the old OTP is cleared after lockout; must request a fresh OTP
        self.assertEqual(
            self.user.post(
                "/api/auth/reset",
                json={
                    "email": "u@example.test",
                    "password": "changed-pw-456",
                    "code": code,
                },
            ).status_code,
            400,
        )
        with redirect_stdout(io.StringIO()) as out2:
            self.user.post("/api/auth/forgot", json={"email": "u@example.test"})
        fresh_code = out2.getvalue().strip().split()[-1]
        self.assertRegex(fresh_code, r"^\d{6}$")
        r = self.user.post(
            "/api/auth/reset",
            json={
                "email": "u@example.test",
                "password": "changed-pw-456",
                "code": fresh_code,
            },
        )
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(self.user.get("/api/me").status_code, 401)

    def test_public_and_auth_boundary(self):
        self.assertEqual(self.user.get("/api/info").json()["morse"]["H"], "....")
        self.assertEqual(self.user.get("/api/portal").status_code, 401)
        self.assertEqual(
            self.user.post(
                "/api/contact",
                json={"text": "test"},
                headers={"origin": "http://other.test"},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.user.post(
                "/api/auth/register",
                json={
                    "role": "admin",
                    "email": "a@b.test",
                    "name": "a",
                    "password": "some-password",
                },
            ).status_code,
            422,
        )

    def test_portal_sessions_30_day_window(self):
        import time

        uid = self.signup(self.user, "sessions30", "user")
        now = time.time()
        with storage.db() as con:
            for idx, age_days in enumerate((5, 20, 40)):
                con.execute(
                    "INSERT INTO communication_sessions(owner,nonce,started) VALUES(?,?,?)",
                    (uid, f"00000000-0000-4000-8000-00000000000{idx}", now - age_days * 86400),
                )
        data = self.user.get("/api/portal").json()
        self.assertEqual(data["totals"]["sessions"], 3)
        returned_ages = sorted((now - row["started"]) / 86400 for row in data["sessions"])
        self.assertEqual(len(returned_ages), 2)
        self.assertTrue(4.5 < returned_ages[0] < 5.5)
        self.assertTrue(19.5 < returned_ages[1] < 20.5)

    def test_disabled_account_otp_rejected_and_codes_cleared(self):
        import time

        from blinkvaani.api import password_of

        uid_reset = self.signup(self.user, "suspendedreset", "user")
        with redirect_stdout(io.StringIO()):
            self.assertEqual(
                self.user.post(
                    "/api/auth/forgot", json={"email": "suspendedreset@example.test"}
                ).status_code,
                200,
            )

        unverified_client = self.client()
        with redirect_stdout(io.StringIO()):
            self.assertEqual(
                unverified_client.post(
                    "/api/auth/register",
                    json={
                        "email": "suspendedverify@example.test",
                        "name": "suspendedverify",
                        "password": "example-pass-123",
                        "role": "user",
                    },
                ).status_code,
                200,
            )

        admin = self.client()
        with storage.db() as con:
            uid_verify = con.execute(
                "SELECT id FROM accounts WHERE email='suspendedverify@example.test'"
            ).fetchone()[0]
            con.execute(
                "INSERT INTO accounts(email,name,role,password,verified) VALUES(?,?,'admin',?,1)",
                ("adminotp@example.test", "Admin", password_of("administrator-pw")),
            )
        self.assertEqual(
            admin.post(
                "/api/auth/login",
                json={"email": "adminotp@example.test", "password": "administrator-pw"},
            ).status_code,
            200,
        )
        for target_id in (uid_reset, uid_verify):
            self.assertEqual(
                admin.post(
                    "/api/action/account-status",
                    json={"target": target_id, "value": "disable"},
                ).status_code,
                200,
            )
        with storage.db() as con:
            remaining_codes = con.execute(
                "SELECT count(*) FROM codes WHERE owner IN (?, ?)",
                (uid_reset, uid_verify),
            ).fetchone()[0]
            self.assertEqual(remaining_codes, 0)
            # Even if a pre-existing OTP row exists, a disabled account cannot verify or reset.
            con.execute(
                "INSERT INTO codes(owner,purpose,digest,expires,tries) VALUES(?,?,?,?,0)",
                (uid_reset, "reset", storage.digest("654321"), time.time() + 600),
            )
            con.execute(
                "INSERT INTO codes(owner,purpose,digest,expires,tries) VALUES(?,?,?,?,0)",
                (uid_verify, "verify", storage.digest("123456"), time.time() + 600),
            )

        reset_resp = self.user.post(
            "/api/auth/reset",
            json={
                "email": "suspendedreset@example.test",
                "password": "new-password-999",
                "code": "654321",
            },
        )
        self.assertEqual(reset_resp.status_code, 400)
        self.assertEqual(
            reset_resp.json()["detail"],
            "Invalid or expired OTP. Request a new one.",
        )

        verify_resp = unverified_client.post(
            "/api/auth/verify",
            json={"email": "suspendedverify@example.test", "code": "123456"},
        )
        self.assertEqual(verify_resp.status_code, 400)
        self.assertEqual(
            verify_resp.json()["detail"],
            "Invalid or expired OTP. Request a new one.",
        )

    def test_self_delete_account_case_insensitive_email(self):
        self.signup(self.user, "delcase", "user")
        resp = self.user.post(
            "/api/action/delete-account",
            json={"value": "DelCase@Example.Test"},
        )
        self.assertEqual(resp.status_code, 200, resp.text)
        self.assertEqual(self.user.get("/api/me").status_code, 401)


if __name__ == "__main__":
    unittest.main()
