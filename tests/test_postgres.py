"""Opt-in integration check. Supply a dedicated disposable blink_test_* database."""

import io
import os
import tempfile
import unittest
import uuid
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient

from blinkvaani import storage
from blinkvaani.api import app, password_of
from blinkvaani.postgres import Connection


class PostgresAdapterTests(unittest.TestCase):
    def test_percent_in_sql_escaped_only_when_params_bound(self):
        raw = Mock()
        con = Connection(raw)
        con.execute("SELECT * FROM audit WHERE event LIKE 'Sign-in failed%'")
        raw.execute.assert_called_with("SELECT * FROM audit WHERE event LIKE 'Sign-in failed%'")
        raw.reset_mock()
        con.execute("SELECT * FROM audit WHERE event LIKE 'Sign-in failed%' LIMIT ?", (30,))
        raw.execute.assert_called_with(
            "SELECT * FROM audit WHERE event LIKE 'Sign-in failed%%' LIMIT %s", (30,)
        )


@unittest.skipUnless(
    os.getenv("BLINKVAANI_TEST_POSTGRES_URL"),
    "Requires a disposable PostgreSQL test database",
)
class PostgresWorkflow(unittest.TestCase):
    def setUp(self):
        import psycopg
        from psycopg import sql
        from psycopg.conninfo import conninfo_to_dict, make_conninfo

        url = os.environ["BLINKVAANI_TEST_POSTGRES_URL"]
        if not conninfo_to_dict(url).get("dbname", "").startswith("blink_test_"):
            self.fail("Expected a disposable blink_test_* database.")
        schema = "fixture_" + uuid.uuid4().hex
        ctrl = psycopg.connect(url, autocommit=True)
        self.addCleanup(ctrl.close)
        ctrl.execute(sql.SQL("CREATE SCHEMA {}").format(sql.Identifier(schema)))
        self.addCleanup(
            ctrl.execute,
            sql.SQL("DROP SCHEMA {} CASCADE").format(sql.Identifier(schema)),
        )
        self.enterContext(
            patch.dict(
                os.environ,
                {
                    "BLINKVAANI_POSTGRES_URL": make_conninfo(
                        url, options="-c search_path=" + schema
                    ),
                    "BLINKVAANI_LOCAL_MAIL": "1",
                    "BLINKVAANI_SMTP": "",
                    "BLINKVAANI_HOST": "",
                },
            )
        )
        temp = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(storage, "DATA", Path(temp)))
        storage.init()
        storage.init()

    def client(self):
        return self.enterContext(
            TestClient(app, base_url="http://localhost", headers={"X-BlinkVaani": "1"})
        )

    def account(self, role):
        c = self.client()
        creds = {
            "role": role,
            "email": role + "@example.test",
            "name": role,
            "password": "PG-test-password",
        }
        with redirect_stdout(io.StringIO()) as output:
            response = c.post("/api/auth/register", json=creds)
        self.assertEqual(response.status_code, 200, response.text)
        code = output.getvalue().strip().split()[-1]
        self.assertEqual(
            c.post("/api/auth/verify", json={**creds, "code": code}).status_code, 200
        )
        login = c.post("/api/auth/login", json=creds)
        self.assertEqual(login.status_code, 200, login.text)
        return c, login.json()["id"]

    def test_postgres_account_to_acknowledgment(self):
        owner, uid = self.account("user")
        carer, cid = self.account("caregiver")

        def act(c, name, **args):
            r = c.post("/api/action/" + name, json=args)
            self.assertEqual(r.status_code, 200, r.text)

        act(owner, "start-session", value=str(uuid.uuid4()))
        act(owner, "save", text="Private test message")
        self.assertEqual(
            owner.get("/api/history").json()["items"][0]["body"], "Private test message"
        )
        act(owner, "invite", value="caregiver@example.test")
        act(carer, "accept", target=uid)
        act(owner, "help", target=cid, text="Help")
        inbox = carer.get("/api/portal").json()
        self.assertNotIn("messages", inbox)
        act(carer, "ack", target=inbox["deliveries"][0]["id"])
        self.assertEqual(owner.get("/api/portal").json()["deliveries"][0]["ack"], 1)
        with storage.db() as con:
            con.execute(
                "INSERT INTO accounts(email,name,role,password,verified) VALUES(?,'Admin','admin',?,1)",
                ("admin@example.test", password_of("PG-admin-password")),
            )
        admin = self.client()
        admin.post(
            "/api/auth/login",
            json={"email": "admin@example.test", "password": "PG-admin-password"},
        ).raise_for_status()
        act(admin, "system", text="Working")
        self.assertEqual(
            admin.get("/api/portal").json()["settings"]["announcement"], "Working"
        )
        self.assertEqual(admin.get("/api/portal").json()["totals"]["sessions"], 1)
        self.assertEqual(admin.post("/api/admin/backup", json={}).status_code, 409)
