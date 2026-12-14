"""Operator-only backup and restore. Use the local console to access private backups."""

import argparse
import os
import sqlite3
from contextlib import closing
from datetime import datetime
from pathlib import Path
from uuid import uuid4

from . import storage


def backup():
    if os.getenv("BLINKVAANI_POSTGRES_URL"):raise ValueError("Use pg_dump for your PostgreSQL database.")
    source = storage.DATA / "blinkvaani.sqlite3"
    if not source.is_file():
        raise ValueError("No local database to back up.")
    folder = storage.DATA / "backups"
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / (
        datetime.now().strftime("%Y%m%d-%H%M%S") + "-" + uuid4().hex[:8] + ".sqlite3"
    )
    with storage.db() as src, closing(sqlite3.connect(path)) as dest:
        src.backup(dest)
    return path


def restore(path):
    if os.getenv("BLINKVAANI_POSTGRES_URL"):raise ValueError("Use pg_restore for your PostgreSQL database.")
    if not path.is_file():
        raise ValueError("Backup does not exist.")
    target = storage.DATA / "blinkvaani.sqlite3"
    if path.resolve() == target.resolve():
        raise ValueError("Choose a backup file.")
    storage.DATA.mkdir(parents=True, exist_ok=True)
    # Stage and verify the database before touching the current file.
    temporary = storage.DATA / ("restore-" + uuid4().hex + ".sqlite3")
    try:
        with (
            closing(
                sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)
            ) as src,
            closing(sqlite3.connect(temporary)) as dest,
        ):
            src.backup(dest)
            expected = {
                "accounts",
                "sessions",
                "codes",
                "links",
                "messages",
                "settings",
                "audit",
            }
            tables = {
                r[0]
                for r in dest.execute(
                    "SELECT name FROM sqlite_master WHERE type='table'"
                )
            }
            version = dest.execute("PRAGMA user_version").fetchone()[0]
            if (
                not expected <= tables
                or not 1 <= version <= len(list(storage.MIGRATIONS.glob("*.sql")))
                or dest.execute("PRAGMA integrity_check").fetchone()[0] != "ok"
                or dest.execute("PRAGMA foreign_key_check").fetchone()
            ):
                raise ValueError("Invalid or incompatible BlinkVaani database.")
            dest.execute("DELETE FROM sessions")
            dest.execute("DELETE FROM codes")
            dest.commit()
            storage.migrate(dest)
            dest.execute("DELETE FROM google_attempts")
            dest.execute("DELETE FROM settings WHERE key='scheduled_restore'")
            dest.commit()
        previous = backup() if target.exists() else None
        os.replace(temporary, target)
        return previous
    finally:
        temporary.unlink(missing_ok=True)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("command", choices=["backup", "restore"])
    p.add_argument("file", type=Path, nargs="?")
    args = p.parse_args()
    if args.command == "backup":
        print("Backup saved:", backup())
        return
    if not args.file:
        p.error("Supply a trusted local backup filename.")
    from .service import exclusive_service

    if input("Type RESTORE to replace the database and revoke sessions: ") == "RESTORE":
        with exclusive_service():
            print("Restored. Previous database backup:", restore(args.file))


if __name__ == "__main__":
    main()
