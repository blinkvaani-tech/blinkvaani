"""Administrator settings and local backup operations."""
import json
import os
import re
import time
from typing import Literal

from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from . import storage
from .maintenance import restore

router = APIRouter(prefix="/api/admin/system", tags=["Administration"])
LANGUAGES = ("en-US", "hi-IN", "mr-IN")
BACKUP_NAME = re.compile(r"[0-9]{8}-[0-9]{6}-[a-f0-9]{8}\.sqlite3")
CONFIG_KEY = "admin_configuration"
RESTORE_KEY = "scheduled_restore"


class Configuration(BaseModel):
    default_language: Literal["en-US", "hi-IN", "mr-IN"] = "en-US"
    languages: list[Literal["en-US", "hi-IN", "mr-IN"]] = Field(default_factory=lambda: list(LANGUAGES), min_length=1, max_length=3)
    maintenance: bool = False
    mail_mode: Literal["automatic", "resend", "smtp", "local"] = "automatic"
    caregiver_mail: bool = True
    audit_days: Literal[0, 30, 90, 365] = 0


class Update(Configuration):
    announcement: str = Field(default="", max_length=400)


class RestoreRequest(BaseModel):
    filename: str = Field(max_length=80)
    confirmation: str = Field(max_length=32)
    password: str = Field(max_length=256)


def config(con):
    record = con.execute("SELECT value FROM settings WHERE key=?", (CONFIG_KEY,)).fetchone()
    return Configuration.model_validate_json(record[0]) if record else Configuration()


def relay_ready():
    from .mail import relay_ready as mail_relay_ready

    return mail_relay_ready()


def public_options(con):
    c = config(con)
    row = con.execute("SELECT value FROM settings WHERE key='announcement'").fetchone()
    return {"default_language": c.default_language, "languages": c.languages,
            "maintenance": c.maintenance, "announcement": row[0] if row else ""}


@router.get("/settings")
def settings(req: Request):
    from .api import user
    from .mail import resend_ready, smtp_ready

    hosted = any(
        os.getenv(k)
        for k in ("BLINKVAANI_HOST", "RENDER_EXTERNAL_HOSTNAME", "KOYEB_PUBLIC_DOMAIN", "SPACE_HOST")
    )
    with storage.db() as con:
        user(req, con, "admin")
        return {**config(con).model_dump(), **public_options(con),
                "smtp_ready": relay_ready(),
                "resend_ready": resend_ready(),
                "smtp_relay_ready": smtp_ready(),
                "smtp_host": os.getenv("BLINKVAANI_SMTP", ""),
                "smtp_sender": os.getenv("BLINKVAANI_FROM", ""),
                "local_mail_available": os.getenv("BLINKVAANI_LOCAL_MAIL") == "1" and not hosted}


@router.post("/settings")
def update(body: Update, req: Request):
    from .api import user
    from .mail import resend_ready, smtp_ready

    hosted = any(
        os.getenv(k)
        for k in ("BLINKVAANI_HOST", "RENDER_EXTERNAL_HOSTNAME", "KOYEB_PUBLIC_DOMAIN", "SPACE_HOST")
    )
    with storage.db() as con:
        con.execute("BEGIN IMMEDIATE")
        actor = user(req, con, "admin")
        if body.default_language not in body.languages or len(body.languages) != len(set(body.languages)):
            raise HTTPException(422, "Enable the default language and choose each language once.")
        if body.mail_mode == "resend" and not resend_ready():
            raise HTTPException(422, "Configure Resend API key and sender on the server first.")
        if body.mail_mode == "smtp" and not smtp_ready():
            raise HTTPException(422, "Configure the SMTP relay and sender on the server first.")
        if body.mail_mode == "local" and (hosted or os.getenv("BLINKVAANI_LOCAL_MAIL") != "1"):
            raise HTTPException(422, "Terminal mail is available only in a local demonstration.")
        values = {CONFIG_KEY: json.dumps(body.model_dump(exclude={"announcement"})),
                  "announcement": body.announcement.strip()}
        for key, value in values.items():
            con.execute("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (key, value))
        if body.audit_days:
            con.execute("DELETE FROM audit WHERE at < ?", (time.time() - body.audit_days * 86400,))
        storage.audit(con, "System configuration updated by administrator " + str(actor["id"]))
    return {"ok": True}


def backups_folder():
    return storage.DATA / "backups"


def trusted_file(name):
    folder = backups_folder()
    if not BACKUP_NAME.fullmatch(name) or folder.is_symlink():
        raise ValueError("Choose an existing local BlinkVaani snapshot.")
    path = folder / name
    if not path.is_file() or path.is_symlink() or path.resolve().parent != folder.resolve():
        raise ValueError("Snapshot is unavailable.")
    return path


@router.get("/backups")
def backup_list(req: Request):
    from .api import user
    with storage.db() as con:
        user(req, con, "admin")
        row = con.execute("SELECT value FROM settings WHERE key=?", (RESTORE_KEY,)).fetchone()
    postgres = bool(os.getenv("BLINKVAANI_POSTGRES_URL"))
    folder = backups_folder()
    items = []
    if not postgres and folder.is_dir() and not folder.is_symlink():
        for path in sorted(folder.glob("*.sqlite3"), reverse=True):
            if BACKUP_NAME.fullmatch(path.name) and path.is_file() and not path.is_symlink():
                stat = path.stat()
                items.append({"filename": path.name, "size": stat.st_size, "at": stat.st_mtime})
    return {"backend": "PostgreSQL" if postgres else "SQLite", "backups": items,
            "pending": row[0] if row else None}


@router.post("/restore")
def schedule(body: RestoreRequest, req: Request):
    from .api import hasher, limit, user
    with storage.db() as con:
        actor = user(req, con, "admin")
    limit("restore:" + str(actor["id"]), 5, 600)
    with storage.db() as con:
        con.execute("BEGIN IMMEDIATE")
        actor = user(req, con, "admin")
        if os.getenv("BLINKVAANI_POSTGRES_URL"):
            raise HTTPException(409, "Use PostgreSQL's native restore tools.")
        if body.confirmation != "RESTORE":
            raise HTTPException(422, "Type RESTORE to confirm.")
        try:
            hasher.verify(actor["password"], body.password)
        except VerifyMismatchError:
            raise HTTPException(403, "Administrator password did not match.")
        try:
            trusted_file(body.filename)
        except ValueError as err:
            raise HTTPException(422, str(err)) from err
        if con.execute("SELECT 1 FROM settings WHERE key=?", (RESTORE_KEY,)).fetchone():
            raise HTTPException(409, "Cancel the pending restore before scheduling another.")
        con.execute("INSERT INTO settings(key,value) VALUES(?,?)", (RESTORE_KEY, body.filename))
        storage.audit(con, "Database restore scheduled by administrator " + str(actor["id"]))
    return {"ok": True}


@router.post("/restore/cancel")
def cancel(req: Request):
    from .api import user
    with storage.db() as con:
        actor = user(req, con, "admin")
        con.execute("DELETE FROM settings WHERE key=?", (RESTORE_KEY,))
        storage.audit(con, "Database restore cancelled by administrator " + str(actor["id"]))
    return {"ok": True}


def apply_scheduled_restore():
    """Called under the service lock, before any browser requests are accepted."""
    if os.getenv("BLINKVAANI_POSTGRES_URL") or not (storage.DATA / "blinkvaani.sqlite3").is_file():
        return
    with storage.db() as con:
        exists = con.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='settings'").fetchone()
        if not exists:
            return
        row = con.execute("SELECT value FROM settings WHERE key=?", (RESTORE_KEY,)).fetchone()
        if not row:
            return
        # Clear the request before snapshotting so a restored copy cannot replay it.
        con.execute("DELETE FROM settings WHERE key=?", (RESTORE_KEY,))
    import sqlite3
    try:
        restore(trusted_file(row[0]))
    except (ValueError, OSError, sqlite3.Error):
        event = "Scheduled database restore failed. The existing database was kept."
    else:
        event = "Scheduled database restore completed. Previous database snapshot saved."
    with storage.db() as con:
        storage.audit(con, event)

