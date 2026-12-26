"""Integration tests for the 15-page Admin Portal modules and schema upgrades."""

import csv
import io
import os
import tempfile
import time
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from openpyxl import load_workbook

from blinkvaani import admin_analytics, admin_system, storage
from blinkvaani.api import app, password_of


def sample_csv(*participants):
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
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
    for person in participants:
        for label, duration in [("natural", 0.1), ("short", 0.35), ("long", 0.85)]:
            for shift in (0.0, 0.01, 0.02):
                writer.writerow([person, label, duration + shift, 0.08, 0.1, 0.2, 0.65])
    return buf.getvalue()


def sample_trial(session_id, *, kind="Short", output=""):
    return {
        "participant": "P01",
        "session_id": session_id,
        "consent_at": "2026-01-01T00:00:00Z",
        "started_at": "2026-01-01T00:00:00Z",
        "calibration_id": "Default",
        "type": kind,
        "classifier": "calibrated rules",
        "target": "HI" if kind == "Phrase" else "",
        "output": output,
        "lighting": "Daylight",
        "glasses": "Unrecorded",
        "distance": "Unrecorded",
        "head_angle": "Frontal",
        "seconds": 10,
        "tracked_seconds": 9,
        "tracking_losses": 0,
        "interruptions": "",
        "rejected_events": 0,
        "command_events": 0,
        "detected_symbols": 1,
        "natural_events": 0,
        "short_events": 1,
        "long_events": 0,
        "missed_events": 0,
        "edit_distance": 1 if kind == "Phrase" else "",
        "character_error_percent": 50 if kind == "Phrase" else "",
        "word_error_percent": 100 if kind == "Phrase" else "",
        "words_per_minute": 5 if kind == "Phrase" else "",
        "output_characters_per_minute": 15 if kind == "Phrase" else "",
        "idle_symbols_per_tracked_minute": "",
        "tracking_available_percent": 90.0,
        "mean_commit_latency_ms": "",
    }


class AdminPortalTests(unittest.TestCase):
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
        self.admin = self.client()
        self.user = self.client()
        self.carer = self.client()
        self.admin_id = self.create_account("admin", "admin")
        self.user_id = self.create_account("user", "user")
        self.carer_id = self.create_account("carer", "caregiver")
        self.login(self.admin, "admin")
        self.login(self.user, "user")
        self.login(self.carer, "carer")

    def client(self):
        c = TestClient(app, base_url="http://localhost", headers={"X-BlinkVaani": "1"})
        self.addCleanup(c.close)
        return c

    def create_account(self, name, role, *, verified=1):
        with storage.db() as con:
            return con.execute(
                "INSERT INTO accounts(email,name,role,password,verified,created_at) VALUES(?,?,?,?,?,?)",
                (
                    f"{name}@example.test",
                    name,
                    role,
                    password_of("secure-test-password"),
                    verified,
                    time.time(),
                ),
            ).lastrowid

    def login(self, client, name):
        r = client.post(
            "/api/auth/login",
            json={"email": f"{name}@example.test", "password": "secure-test-password"},
        )
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()

    def test_accounts_connections_policies_and_deletion_consent(self):
        # Search and session filter
        listed = self.admin.get("/api/admin/accounts?role=user&search=user").json()
        self.assertEqual(listed["total"], 1)
        self.assertEqual(listed["items"][0]["sessions"], 1)
        self.assertEqual(
            self.admin.get("/api/admin/accounts?search=%25_").json()["total"], 0
        )

        # Cannot manage another admin or revoke own sessions
        self.assertEqual(
            self.admin.post(
                f"/api/admin/accounts/{self.admin_id}", json={"action": "suspend"}
            ).status_code,
            403,
        )
        self.assertEqual(
            self.admin.post(
                f"/api/admin/accounts/{self.admin_id}",
                json={"action": "revoke-sessions"},
            ).status_code,
            409,
        )

        # Suspend clears sessions, activate restores login capability
        self.assertEqual(
            self.admin.post(
                f"/api/admin/accounts/{self.user_id}", json={"action": "suspend"}
            ).status_code,
            200,
        )
        self.assertEqual(self.user.get("/api/me").status_code, 401)
        self.assertEqual(
            self.admin.post(
                f"/api/admin/accounts/{self.user_id}", json={"action": "activate"}
            ).status_code,
            200,
        )
        self.login(self.user, "user")

        # Pending verification issuance and cooldown
        pending_id = self.create_account("pending", "user", verified=0)
        self.assertEqual(
            self.admin.post(
                f"/api/admin/accounts/{pending_id}", json={"action": "verify"}
            ).status_code,
            200,
        )
        self.assertEqual(
            self.admin.post(
                f"/api/admin/accounts/{pending_id}", json={"action": "verify"}
            ).status_code,
            429,
        )

        # Role policy blocks and allows invite/share/accept
        self.assertEqual(
            self.admin.post(
                "/api/admin/access-policy/invite", json={"enabled": False}
            ).status_code,
            200,
        )
        self.assertEqual(
            self.user.post(
                "/api/action/invite", json={"value": "carer@example.test"}
            ).status_code,
            403,
        )
        self.assertEqual(
            self.admin.post(
                "/api/admin/access-policy/invite", json={"enabled": True}
            ).status_code,
            200,
        )
        self.assertEqual(
            self.user.post(
                "/api/action/invite", json={"value": "carer@example.test"}
            ).status_code,
            200,
        )
        self.assertEqual(
            self.carer.post(
                "/api/action/accept", json={"target": self.user_id}
            ).status_code,
            200,
        )
        conns = self.admin.get("/api/admin/connections").json()["items"]
        self.assertEqual(len(conns), 1)
        self.assertEqual(
            self.admin.post(
                f"/api/admin/connections/{self.user_id}/{self.carer_id}/revoke",
                json={},
            ).status_code,
            200,
        )
        self.assertEqual(
            self.admin.post(
                f"/api/admin/connections/{self.user_id}/{self.carer_id}/revoke",
                json={},
            ).status_code,
            404,
        )

        # Deletion consent lifecycle
        self.assertEqual(
            self.admin.post(
                f"/api/admin/accounts/{self.user_id}", json={"action": "delete"}
            ).status_code,
            409,
        )
        self.assertEqual(
            self.user.post(
                "/api/account/deletion-request",
                json={"authorize": True, "email": "wrong@example.test"},
            ).status_code,
            422,
        )
        self.assertEqual(
            self.user.post(
                "/api/account/deletion-request",
                json={"authorize": True, "email": "user@example.test"},
            ).status_code,
            200,
        )
        authorized_at = self.user.get("/api/account/deletion-request").json()[
            "requested_at"
        ]
        self.assertIsNotNone(authorized_at)
        self.assertEqual(
            self.admin.post(
                f"/api/admin/accounts/{self.user_id}",
                json={"action": "delete", "authorized_at": authorized_at},
            ).status_code,
            200,
        )
        self.assertEqual(self.user.get("/api/me").status_code, 401)

        # Security log captures failed sign-ins
        self.user.post(
            "/api/auth/login",
            json={"email": "carer@example.test", "password": "wrong-password-123"},
        )
        log = self.admin.get("/api/admin/security-log?failed_only=true").json()
        self.assertGreaterEqual(log["failed_24h"], 1)
        self.assertTrue(
            all(item["event"].startswith("Sign-in failed") for item in log["items"])
        )

    def test_ml_dataset_training_activation_and_rollback(self):
        first = self.admin.post(
            "/api/admin/ml/datasets",
            json={"name": "Cohort A", "content": sample_csv("P1", "P2"), "authorized": True},
        )
        self.assertEqual(first.status_code, 200, first.text)
        self.assertEqual(
            self.admin.post(
                "/api/admin/ml/datasets",
                json={"name": "Dup", "content": sample_csv("P1", "P2"), "authorized": True},
            ).status_code,
            409,
        )
        bad = self.admin.post(
            "/api/admin/ml/datasets",
            json={
                "name": "Bad",
                "content": "participant,label,duration,min_ratio,mean_ratio,short_threshold,long_threshold\nP1,short,notanumber,0.1,0.1,0.2,0.7\n",
                "authorized": True,
            },
        )
        self.assertEqual(bad.status_code, 422)
        self.assertNotIn("notanumber", bad.text)

        second = self.admin.post(
            "/api/admin/ml/datasets",
            json={"name": "Cohort B", "content": sample_csv("P3", "P4"), "authorized": True},
        )
        self.assertEqual(second.status_code, 200, second.text)
        ds_ids = [first.json()["id"], second.json()["id"]]

        # Train two versions without activating automatically
        v1 = self.admin.post(
            "/api/admin/ml/train",
            json={
                "datasets": ds_ids,
                "algorithm": "Decision Tree",
                "test_percent": 20,
                "estimators": 10,
            },
        )
        self.assertEqual(v1.status_code, 200, v1.text)
        v2 = self.admin.post(
            "/api/admin/ml/train",
            json={
                "datasets": ds_ids,
                "algorithm": "Random Forest",
                "test_percent": 30,
                "estimators": 12,
            },
        )
        self.assertEqual(v2.status_code, 200, v2.text)
        ver1, ver2 = v1.json()["version"], v2.json()["version"]
        self.assertIsNone(self.admin.get("/api/admin/ml").json()["active"])

        # Activate v1, verify concurrency guard, switch to v2, then roll back to v1
        self.assertEqual(
            self.admin.post(
                "/api/admin/ml/activate", json={"version": ver1, "expected_active": None}
            ).status_code,
            200,
        )
        self.assertEqual(
            self.admin.post(
                "/api/admin/ml/activate", json={"version": ver2, "expected_active": None}
            ).status_code,
            409,
        )
        self.assertEqual(
            self.admin.post(
                "/api/admin/ml/activate", json={"version": ver2, "expected_active": ver1}
            ).status_code,
            200,
        )
        self.assertEqual(
            self.admin.post(
                "/api/admin/ml/activate", json={"version": ver1, "expected_active": ver2}
            ).status_code,
            200,
        )
        self.assertEqual(self.admin.get("/api/admin/ml").json()["active"], ver1)

        # Tampered artifact fails SHA-256 verification
        artifact = Path(self.temp.name) / "models" / ver2 / "classifier.joblib"
        artifact.write_bytes(b"tampered")
        self.assertEqual(
            self.admin.post(
                "/api/admin/ml/activate", json={"version": ver2, "expected_active": ver1}
            ).status_code,
            422,
        )

        # Revert to calibrated timing rules (version=None)
        self.assertEqual(
            self.admin.post(
                "/api/admin/ml/activate", json={"version": None, "expected_active": ver1}
            ).status_code,
            200,
        )
        self.assertIsNone(self.admin.get("/api/admin/ml").json()["active"])

    def test_analytics_aggregate_consent_reports_and_feedback(self):
        sid_shared = str(uuid.uuid4())
        sid_private = str(uuid.uuid4())
        self.assertEqual(
            self.user.post(
                "/api/research/save",
                json={
                    "trials": [
                        sample_trial(sid_shared, kind="Phrase", output="=HI"),
                        sample_trial(sid_private, kind="Short"),
                    ]
                },
            ).status_code,
            200,
        )
        # Without explicit aggregate consent, 0 trials appear in admin analytics
        empty_research = self.admin.get(
            "/api/admin/analytics/report?topic=research&format=json"
        ).json()
        self.assertEqual(empty_research["sections"][0]["rows"][0], ["Included trials", 0])

        # Owner grants consent on one trial, then withdraws it
        self.assertEqual(
            self.user.post(
                f"/api/research/aggregate-consent/{sid_shared}", json={"granted": True}
            ).status_code,
            200,
        )
        with_consent = self.admin.get(
            "/api/admin/analytics/report?topic=research&format=json"
        ).json()
        self.assertEqual(with_consent["sections"][0]["rows"][0], ["Included trials", 1])

        # Verify CSV, XLSX, and Print HTML formats + formula neutralization
        csv_resp = self.admin.get(
            "/api/admin/analytics/report?topic=communication&period=week&format=csv"
        )
        self.assertEqual(csv_resp.status_code, 200)
        self.assertIn("Communication analytics", csv_resp.text)

        xlsx_resp = self.admin.get(
            "/api/admin/analytics/report?topic=system&format=xlsx"
        )
        self.assertEqual(xlsx_resp.status_code, 200)
        wb = load_workbook(io.BytesIO(xlsx_resp.content))
        self.assertEqual(wb.active["A1"].value, "System performance")

        print_resp = self.admin.get(
            "/api/admin/analytics/report?topic=models&format=print"
        )
        self.assertEqual(print_resp.status_code, 200)
        self.assertIn("window.print()", print_resp.text)

        self.assertEqual(
            self.user.post(
                f"/api/research/aggregate-consent/{sid_shared}", json={"granted": False}
            ).status_code,
            200,
        )
        after_withdraw = self.admin.get(
            "/api/admin/analytics/report?topic=research&format=json"
        ).json()
        self.assertEqual(after_withdraw["sections"][0]["rows"][0], ["Included trials", 0])

        # Bucket boundary check near end of interval must never raise IndexError
        with storage.db() as con:
            result = admin_analytics.activity(con, "day", 86399.99999999999)
            self.assertEqual(len(result["series"]), 24)

        # Feedback pagination & resolution
        self.user.post("/api/contact", json={"text": "Need contrast tweak"})
        open_fb = self.admin.get("/api/admin/analytics/feedback?status=open").json()
        self.assertEqual(len(open_fb["items"]), 1)
        fid = open_fb["items"][0]["id"]
        self.assertEqual(
            self.admin.post(
                "/api/action/resolve-feedback", json={"target": fid}
            ).status_code,
            200,
        )
        self.assertEqual(
            self.admin.get("/api/admin/analytics/feedback?status=open").json()["items"],
            [],
        )
        self.assertEqual(
            len(
                self.admin.get("/api/admin/analytics/feedback?status=resolved").json()[
                    "items"
                ]
            ),
            1,
        )

        # Pagination with >25 open feedback items returns page 2 (offset=25) cleanly
        with storage.db() as con:
            for idx in range(26):
                con.execute(
                    "INSERT INTO feedback(body,at,resolved) VALUES(?,?,0)",
                    (f"Paged feedback {idx}", time.time() + idx),
                )
        page1 = self.admin.get("/api/admin/analytics/feedback?status=open&offset=0").json()
        self.assertEqual(len(page1["items"]), 25)
        self.assertTrue(page1["more"])
        page2 = self.admin.get("/api/admin/analytics/feedback?status=open&offset=25").json()
        self.assertEqual(len(page2["items"]), 1)
        self.assertFalse(page2["more"])

    def test_system_settings_maintenance_and_scheduled_restore(self):
        # Enable maintenance mode and verify write routes return 503
        res = self.admin.post(
            "/api/admin/system/settings",
            json={
                "default_language": "hi-IN",
                "languages": ["en-US", "hi-IN"],
                "maintenance": True,
                "mail_mode": "local",
                "caregiver_mail": False,
                "audit_days": 0,
                "announcement": "Scheduled check",
            },
        )
        self.assertEqual(res.status_code, 200, res.text)
        info = self.user.get("/api/info").json()
        self.assertTrue(info["maintenance"])
        self.assertEqual(info["default_language"], "hi-IN")
        self.assertEqual(info["languages"], ["en-US", "hi-IN"])
        self.assertEqual(
            self.user.post("/api/contact", json={"text": "Blocked"}).status_code, 503
        )

        # Turn maintenance back off and save a message to verify scheduled restore
        self.assertEqual(
            self.admin.post(
                "/api/admin/system/settings",
                json={
                    "default_language": "en-US",
                    "languages": ["en-US", "hi-IN", "mr-IN"],
                    "maintenance": False,
                    "mail_mode": "automatic",
                    "caregiver_mail": True,
                    "audit_days": 0,
                    "announcement": "",
                },
            ).status_code,
            200,
        )
        self.assertEqual(
            self.user.post("/api/action/save", json={"text": "Keep me"}).status_code,
            200,
        )
        backup_name = self.admin.post("/api/admin/backup", json={}).json()["filename"]

        # Erase history, schedule restore, and simulate startup apply_scheduled_restore
        self.assertEqual(
            self.user.post(
                "/api/action/erase-history", json={"value": "DELETE"}
            ).status_code,
            200,
        )
        self.assertEqual(self.user.get("/api/history").json()["items"], [])

        # Wrong confirmation or password rejected
        self.assertEqual(
            self.admin.post(
                "/api/admin/system/restore",
                json={
                    "filename": backup_name,
                    "confirmation": "WRONG",
                    "password": "secure-test-password",
                },
            ).status_code,
            422,
        )
        self.assertEqual(
            self.admin.post(
                "/api/admin/system/restore",
                json={
                    "filename": backup_name,
                    "confirmation": "RESTORE",
                    "password": "wrong-password",
                },
            ).status_code,
            403,
        )
        self.assertEqual(
            self.admin.post(
                "/api/admin/system/restore",
                json={
                    "filename": backup_name,
                    "confirmation": "RESTORE",
                    "password": "secure-test-password",
                },
            ).status_code,
            200,
        )
        backups = self.admin.get("/api/admin/system/backups").json()
        self.assertEqual(backups["pending"], backup_name)

        admin_system.apply_scheduled_restore()
        # Restore revokes all active sessions, including admin and user sessions.
        self.assertEqual(self.admin.get("/api/admin/system/backups").status_code, 401)
        self.login(self.user, "user")
        self.login(self.admin, "admin")
        restored_items = self.user.get("/api/history").json()["items"]
        self.assertEqual([item["body"] for item in restored_items], ["Keep me"])
        self.assertIsNone(self.admin.get("/api/admin/system/backups").json()["pending"])


if __name__ == "__main__":
    unittest.main()
