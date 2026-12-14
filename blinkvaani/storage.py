import hashlib
import os
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(os.environ.get("BLINKVAANI_DATA") or ROOT / "runtime")
MIGRATIONS = Path(__file__).parent / "migrations"


@contextmanager
def db():
    url = os.getenv("BLINKVAANI_POSTGRES_URL")
    if url:
        from .postgres import connect

        with connect(url) as con:
            yield con
        return
    DATA.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(DATA / "blinkvaani.sqlite3", timeout=10)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    try:
        with con:
            yield con
    finally:
        con.close()


def migrate(con):
    con.execute("BEGIN IMMEDIATE")
    current = con.execute("PRAGMA user_version").fetchone()[0]
    scripts = sorted(MIGRATIONS.glob("*.sql"))
    if current > len(scripts):
        raise RuntimeError("The database requires a newer BlinkVaani version.")
    for version, script in enumerate(scripts, 1):
        if version > current:
            for sql in statements(script):
                con.execute(sql)
            con.execute(f"PRAGMA user_version={version}")


def statements(script):
    sql = ""
    for line in script.read_text(encoding="utf8").splitlines(True):
        sql += line
        if sqlite3.complete_statement(sql):
            yield sql
            sql = ""
    if sql.strip():
        raise ValueError(f"Incomplete migration {script.name}")


def init():
    with db() as con:
        if os.getenv("BLINKVAANI_POSTGRES_URL"):
            from . import postgres

            postgres.migrate(con, sorted(MIGRATIONS.glob("*.sql")), statements)
        else:
            migrate(con)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def audit(con, event):
    con.execute("INSERT INTO audit(event,at) VALUES (?,?)", (event, time.time()))


def rows(cursor):
    return [dict(r) for r in cursor]
