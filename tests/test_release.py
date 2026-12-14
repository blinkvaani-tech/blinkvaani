import concurrent.futures
import io
import tempfile
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from openpyxl import load_workbook

from blinkvaani import storage
from blinkvaani.api import app, password_of, verify_otp
from blinkvaani.maintenance import backup, restore
from blinkvaani.service import exclusive_service


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)
        var = patch.object(storage, "DATA", Path(self.dir.name))
        var.start()
        self.addCleanup(var.stop)
        storage.init()
        self.client = TestClient(
            app, base_url="http://localhost", headers={"X-BlinkVaani": "1"}
        )
        self.addCleanup(self.client.close)
        self.account("member", "user")

    def account(self, name, role):
        with storage.db() as db:
            return db.execute(
                "INSERT INTO accounts(email,name,role,password,verified) VALUES(?,?,?,?,1)",
                (
                    name + "@example.test",
                    name,
                    role,
                    password_of("private-test-password"),
                ),
            ).lastrowid

    def login(self, name="member", remember=False):
        return self.client.post(
            "/api/auth/login",
            json={
                "email": name + "@example.test",
                "password": "private-test-password",
                "remember": remember,
            },
        )

    def act(self, action, **data):
        return self.client.post("/api/action/" + action, json=data)

    def test_migration_from_original_database_and_restore(self):
        with tempfile.TemporaryDirectory() as t, patch.object(storage, "DATA", Path(t)):
            with storage.db() as con:
                con.executescript((storage.MIGRATIONS / "001_initial.sql").read_text())
                con.execute("PRAGMA user_version=1")
                con.execute(
                    "INSERT INTO accounts(email,name,role,password) VALUES('u','User','user','fixture')"
                )
                con.execute(
                    "INSERT INTO messages(owner,body,at) VALUES(1,'preserved',123)"
                )
            old = backup()
            with concurrent.futures.ThreadPoolExecutor(2) as pool:
                list(pool.map(lambda _: storage.init(), range(2)))
            with storage.db() as con:
                self.assertEqual(
                    tuple(con.execute("SELECT body,favorite FROM messages").fetchone()),
                    ("preserved", 0),
                )
                con.execute("DELETE FROM messages")
            previous = restore(old)
            self.assertTrue(previous.exists())
            with storage.db() as con:
                self.assertEqual(
                    con.execute("SELECT body FROM messages").fetchone()[0], "preserved"
                )

    def test_history_scope_and_literal_excel(self):
        self.login()
        self.act("save", text="=private")
        m = self.client.get("/api/history?limit=1").json()["items"][0]
        self.act("favorite", target=m["id"], value="on")
        self.assertEqual(
            self.client.get("/api/history").json()["items"][0]["favorite"], 1
        )
        payload = {"ids": [m["id"]], "confirmed": True}
        response = self.client.post("/api/history/workbook", json=payload)
        sheet = load_workbook(io.BytesIO(response.content)).active
        self.assertEqual(sheet["B2"].value, "=private")
        self.assertEqual(sheet["B2"].data_type, "s")
        self.account("another", "user")
        self.login("another")
        self.assertEqual(
            self.client.post("/api/history/workbook", json=payload).status_code, 404
        )
        self.assertEqual(self.act("erase-history", value="DELETE").status_code, 200)
        self.login()
        self.assertEqual(len(self.client.get("/api/history").json()["items"]), 1)
        self.assertEqual(self.act("erase-history", value="bad").status_code, 422)
        self.act("erase-history", value="DELETE")
        self.assertEqual(self.client.get("/api/history").json()["items"], [])

    def test_session_idempotency_permissions_and_remember(self):
        standard = self.login()
        self.assertNotIn("Max-Age", standard.headers["set-cookie"])
        self.assertIn(
            "Max-Age=2592000", self.login(remember=True).headers["set-cookie"]
        )
        key = str(uuid.uuid4())
        for _ in range(2):
            self.assertEqual(self.act("start-session", value=key).status_code, 200)
        self.assertEqual(self.client.get("/api/portal").json()["totals"]["sessions"], 1)
        carer = self.account("carer", "caregiver")
        self.act("invite", value="carer@example.test")
        self.login("carer")
        self.act("accept", target=1)
        self.login()
        self.act("permission", target=carer, value="allow_messages", text="off")
        self.assertEqual(
            self.act("share", target=carer, text="private").status_code, 403
        )
        self.assertEqual(self.act("help", target=carer).status_code, 200)

    def test_operator_guard_and_health(self):
        self.assertEqual(self.client.get("/api/health").json()["database"], "available")
        self.login()
        self.assertEqual(
            self.client.post("/api/admin/backup", json={}).status_code, 403
        )
        self.account("operator", "admin")
        self.login("operator")
        name = self.client.post("/api/admin/backup", json={}).json()["filename"]
        self.assertTrue((storage.DATA / "backups" / name).is_file())
        with exclusive_service(), self.assertRaises(RuntimeError), exclusive_service():
            pass

    def test_authenticator_rfc_vector_and_replay(self):
        with patch("blinkvaani.api.time.time", return_value=59):
            key = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
            self.assertEqual(verify_otp(key, "287082", -1), 1)
            self.assertIsNone(verify_otp(key, "287082", 1))
            self.assertIsNone(verify_otp(key, "wrong", -1))
