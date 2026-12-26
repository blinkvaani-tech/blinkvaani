"""Local web application and role-scoped portal API."""

import base64
import hmac
import json
import os
import re
import secrets
import sys
import time
import uuid
from contextlib import asynccontextmanager
from urllib.parse import urlsplit

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import BackgroundTasks, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import admin_system, public_web, storage
from .engine import CODES, Calibration
from .google_login import router as google_router
from .history import router as history_router
from .mail import DeliveryError, deliver, notify_caregiver, select_provider
from .research_reports import router as research_router
from .storage import ROOT, audit, db, digest, rows
from .vision import camera_route


def bootstrap_admin():
    email = os.getenv("BLINKVAANI_ADMIN_EMAIL", "").strip().lower()
    password = os.getenv("BLINKVAANI_ADMIN_PASSWORD", "")
    if not email or len(password) < 10 or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
        return
    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        if con.execute("SELECT count(*) FROM accounts WHERE role='admin'").fetchone()[0]:
            return
        if con.execute("SELECT 1 FROM accounts WHERE email=?", (email,)).fetchone():
            return
        con.execute(
            "INSERT INTO accounts(email,name,role,password,verified,created_at) VALUES(?,'Administrator','admin',?,1,?)",
            (email, hasher.hash(password), time.time()),
        )
        audit(con, "Bootstrap administrator configured")


@asynccontextmanager
async def lifespan(app):
    storage.init()
    bootstrap_admin()
    yield


app = FastAPI(title="BlinkVaani AI", lifespan=lifespan)
hasher = PasswordHasher()
LOCAL = {"localhost", "127.0.0.1", "::1"}


def allowed_host(host):
    if not host:
        return False
    return host.lower() in (LOCAL | public_web.configured_hosts())


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(req: Request, exc: StarletteHTTPException):
    if (
        exc.status_code == 404
        and not req.url.path.startswith("/api/")
        and req.method in ("GET", "HEAD")
    ):
        return HTMLResponse(
            public_web.render_not_found_html(),
            status_code=404,
            headers={
                "X-Robots-Tag": "noindex, nofollow",
                "Cache-Control": "no-store",
            },
        )
    return JSONResponse({"detail": exc.detail}, status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def invalid_request(req, exc):
    # Validation details can include password and message inputs.
    return JSONResponse({"detail": "Check the submitted fields."}, 422)


@app.exception_handler(Exception)
async def unexpected_error(req, exc):
    # Only a code-owned route template and error type belong in the operator log.
    route = getattr(req.scope.get("route"), "path", "unknown")
    try:
        with db() as con:
            audit(con, "Application error: " + route + " " + type(exc).__name__)
    except Exception as audit_exc:  # noqa: BLE001
        print("Audit logging failed:", type(audit_exc).__name__, file=sys.stderr)
    return JSONResponse(
        {
            "detail": "The operation failed. Try again or contact the project administrator."
        },
        500,
    )


def client_ip(req: Request) -> str:
    proxy_secret = os.getenv("BLINKVAANI_PROXY_SECRET", "").strip()
    forwarded_ip = req.headers.get("x-blinkvaani-client-ip", "").strip()
    if (
        proxy_secret
        and forwarded_ip
        and hmac.compare_digest(req.headers.get("x-blinkvaani-proxy-secret", "").strip(), proxy_secret)
    ):
        return forwarded_ip[:64]
    return req.client.host if req.client else "unknown"


def valid_write_origin(req: Request, origin: str | None) -> bool:
    if not origin:
        return True
    parsed = urlsplit(origin)
    origin_netloc = parsed.netloc.lower()
    host_header = (req.headers.get("host") or "").lower()
    if origin_netloc == host_header:
        return True
    proxy_secret = os.getenv("BLINKVAANI_PROXY_SECRET", "").strip()
    if proxy_secret and not hmac.compare_digest(
        req.headers.get("x-blinkvaani-proxy-secret", "").strip(), proxy_secret
    ):
        return False
    origin_host = (parsed.hostname or "").lower()
    site_host = (urlsplit(public_web.site_url()).hostname or "").lower()
    return parsed.scheme == "https" and (
        origin_host in public_web.configured_hosts() or (bool(site_host) and origin_host == site_host)
    )


@app.middleware("http")
async def protect(req, call_next):
    if not allowed_host(req.url.hostname):
        return JSONResponse({"detail": "Unconfigured hostname."}, 400)
    origin = req.headers.get("origin")
    if req.method not in ("GET", "HEAD", "OPTIONS") and (
        not req.headers.get("x-blinkvaani") or not valid_write_origin(req, origin)
    ):
        return JSONResponse({"detail": "Request origin rejected."}, 403)
    if req.method == "POST" and req.url.path in {"/api/auth/register", "/api/contact", "/api/research/save"}:
        with db() as con:
            during_maintenance = admin_system.config(con).maintenance
        if during_maintenance:
            return JSONResponse({"detail": "Maintenance is active. Try this operation later."}, 503)
    res = await call_next(req)
    if (
        res.status_code == 404
        and not req.url.path.startswith("/api/")
        and req.method in ("GET", "HEAD")
        and "text/html" not in (res.headers.get("content-type") or "").lower()
    ):
        res = HTMLResponse(public_web.render_not_found_html(), status_code=404)
    res.headers["Cache-Control"] = "no-store"
    res.headers["X-Content-Type-Options"] = "nosniff"
    res.headers["Referrer-Policy"] = "no-referrer"
    res.headers["X-Frame-Options"] = "DENY"
    res.headers["Permissions-Policy"] = "camera=(self), microphone=(), geolocation=()"
    if req.url.path.startswith("/api/") or res.status_code == 404:
        res.headers["X-Robots-Tag"] = "noindex, nofollow"
    return res


def user(req, con, role=None):
    u = con.execute(
        "SELECT a.* FROM accounts a JOIN sessions s ON s.owner=a.id WHERE s.token=? AND s.expires>? AND a.active=1",
        (digest(req.cookies.get("blink_session", "")), time.time()),
    ).fetchone()
    if not u:
        raise HTTPException(401, "Sign in to continue.")
    if role and u["role"] != role:
        raise HTTPException(403, "This account cannot use that action.")
    return u


def public(u):
    return {
        **{k: u[k] for k in ("id", "name", "email", "role")},
        "prefs": json.loads(u["prefs"]),
    }


def limit(key, maximum, window):
    now = time.time()
    with db() as con:
        con.execute("DELETE FROM limits WHERE until<?", (now,))
        con.execute(
            "INSERT INTO limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=limits.count+1",
            (key, now + window),
        )
        n = con.execute("SELECT count FROM limits WHERE key=?", (key,)).fetchone()[0]
    if n > maximum:
        raise HTTPException(429, "Please wait before trying again.")


class Credentials(BaseModel):
    remember: bool = False
    assisted: bool = False
    email: str = Field(max_length=254)
    password: str = Field(default="", max_length=256)
    name: str = Field(default="", max_length=80)
    role: str = "user"
    code: str = Field(default="", max_length=64)


def email_of(s):
    s = s.strip().lower()
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", s):
        raise HTTPException(422, "Enter a valid email.")
    return s


def password_of(s):
    if len(s) < 10:
        raise HTTPException(422, "Use at least 10 characters for the password.")
    return hasher.hash(s)


def send_code(con, u, purpose):
    code = f"{secrets.randbelow(1_000_000):06d}"
    mail_mode = admin_system.config(con).mail_mode
    provider = select_provider(mail_mode)
    hosted_env = any(
        os.getenv(k)
        for k in ("BLINKVAANI_HOST", "RENDER_EXTERNAL_HOSTNAME", "KOYEB_PUBLIC_DOMAIN", "SPACE_HOST")
    )
    if provider:
        subject = (
            "BlinkVaani Password Reset OTP"
            if purpose == "reset"
            else "BlinkVaani Email Verification OTP"
        )
        label = "password reset" if purpose == "reset" else "email verification"
        body = (
            f"Your BlinkVaani {label} OTP is: {code}\n\n"
            "Enter this 6-digit OTP within 15 minutes.\n"
            "If you did not request this code, ignore this message."
        )
        try:
            deliver(
                u["email"],
                subject,
                body,
                mail_mode=mail_mode,
            )
        except DeliveryError as exc:
            raise HTTPException(
                503, "Email service unavailable. Try again later."
            ) from exc
    elif mail_mode in ("automatic", "local") and os.getenv("BLINKVAANI_LOCAL_MAIL") == "1" and not hosted_env:
        print(f"Local demo mail for {u['email']} ({purpose}): {code}", flush=True)
    else:
        raise HTTPException(503, "Configure Resend HTTPS API, SMTP, or local demo-mail mode.")
    con.execute(
        "INSERT INTO codes VALUES(?,?,?,?,0) ON CONFLICT(owner,purpose) DO UPDATE SET digest=excluded.digest,expires=excluded.expires,tries=0",
        (u["id"], purpose, digest(code), time.time() + 900),
    )


@app.post("/api/auth/{action}")
def auth(action: str, p: Credentials, req: Request, res: Response):
    email = email_of(p.email)
    limit("auth:" + client_ip(req) + ":" + action, 40, 600)
    if action in ("register", "forgot", "resend"):
        limit("mail:" + email + ":" + action, 4, 900)
    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        u = con.execute("SELECT * FROM accounts WHERE email=?", (email,)).fetchone()
        if action == "register":
            if p.role not in ("user", "caregiver") or not p.name.strip():
                raise HTTPException(422, "Choose a role and enter your name.")
            pw = password_of(p.password)
            if not u:
                added = con.execute(
                    "INSERT INTO accounts(email,name,role,password,created_at) VALUES(?,?,?,?,?) RETURNING id",
                    (email, p.name.strip(), p.role, pw, time.time()),
                ).fetchone()[0]
                send_code(
                    con,
                    con.execute(
                        "SELECT * FROM accounts WHERE email=?", (email,)
                    ).fetchone(),
                    "verify",
                )
                if p.assisted:
                    audit(con, "Caregiver-assisted account setup")
                audit(con, f"Registered {p.role} account {added}")
            return {
                "notice": "Check your email for the verification code. Existing accounts can sign in or request a new code."
            }
        if action in ("forgot", "resend"):
            if u and u["active"] and (action == "forgot" or not u["verified"]):
                send_code(con, u, "reset" if action == "forgot" else "verify")
            return {"notice": "If the account is eligible, a 6-digit OTP has been sent."}
        if action in ("reset", "verify"):
            c = con.execute(
                "SELECT * FROM codes WHERE owner=? AND purpose=?",
                (u["id"] if u else 0, action),
            ).fetchone()
            submitted = p.code.strip()
            if not u or not u["active"] or not c or c["expires"] < time.time():
                if u and c:
                    con.execute(
                        "DELETE FROM codes WHERE owner=? AND purpose=?",
                        (u["id"], action),
                    )
                return JSONResponse({"detail": "Invalid or expired OTP. Request a new one."}, 400)
            if int(c["tries"] or 0) >= 5:
                con.execute(
                    "DELETE FROM codes WHERE owner=? AND purpose=?",
                    (u["id"], action),
                )
                return JSONResponse(
                    {"detail": "Too many incorrect OTP attempts. Request a new one."}, 400
                )
            if not submitted or not hmac.compare_digest(c["digest"], digest(submitted)):
                next_tries = int(c["tries"] or 0) + 1
                if next_tries >= 5:
                    con.execute(
                        "DELETE FROM codes WHERE owner=? AND purpose=?",
                        (u["id"], action),
                    )
                    audit(con, f"Account {u['id']} exceeded {action} OTP attempts")
                    return JSONResponse(
                        {"detail": "Too many incorrect OTP attempts. Request a new one."}, 400
                    )
                con.execute(
                    "UPDATE codes SET tries=? WHERE owner=? AND purpose=?",
                    (next_tries, u["id"], action),
                )
                return JSONResponse(
                    {"detail": f"Invalid OTP ({5 - next_tries} attempt(s) left)."}, 400
                )
            if action == "reset":
                con.execute(
                    "UPDATE accounts SET password=?,verified=1 WHERE id=?",
                    (password_of(p.password), u["id"]),
                )
                con.execute("DELETE FROM sessions WHERE owner=?", (u["id"],))
            else:
                con.execute("UPDATE accounts SET verified=1 WHERE id=?", (u["id"],))
            con.execute(
                "DELETE FROM codes WHERE owner=? AND purpose=?", (u["id"], action)
            )
            audit(con, f"Account {u['id']} completed " + ("password recovery" if action == "reset" else "email verification"))
            return {"notice": "Account updated. You can sign in."}
        if action != "login":
            raise HTTPException(404)
        try:
            valid = u and u["active"] and hasher.verify(u["password"], p.password)
        except VerifyMismatchError:
            valid = False
        if not valid:
            # Returning a denial commits the audit record without creating a session.
            audit(con, f"Sign-in failed for account {u['id']}" if u else "Sign-in failed for an unknown account")
            return JSONResponse({"detail": "Invalid credentials."}, 401)
        if not u["verified"]:
            raise HTTPException(403, "Verify your email first.")
        if u["role"] == "admin" and u["otp_secret"]:
            step = verify_otp(u["otp_secret"], p.code, u["otp_step"])
            if step is None:
                audit(con, f"Sign-in failed for account {u['id']} at authenticator verification")
                return JSONResponse({"detail": "Enter a fresh authenticator code."}, 401)
            con.execute("UPDATE accounts SET otp_step=? WHERE id=?", (step, u["id"]))
        token = secrets.token_urlsafe(32)
        lifetime = 2592000 if p.remember else 86400
        con.execute("DELETE FROM sessions WHERE expires<=?", (time.time(),))
        con.execute(
            "INSERT INTO sessions VALUES(?,?,?)",
            (digest(token), u["id"], time.time() + lifetime),
        )
        res.set_cookie(
            "blink_session",
            token,
            max_age=lifetime if p.remember else None,
            httponly=True,
            samesite="strict",
            secure=req.url.scheme == "https" or req.url.hostname not in LOCAL,
        )
        return public(u)


@app.get("/api/me")
def me(req: Request):
    with db() as con:
        return public(user(req, con))


@app.post("/api/logout")
def logout(req: Request, res: Response):
    with db() as con:
        con.execute(
            "DELETE FROM sessions WHERE token=?",
            (digest(req.cookies.get("blink_session", "")),),
        )
    res.delete_cookie("blink_session")
    return {"ok": True}


class Action(BaseModel):
    text: str = Field(default="", max_length=2000)
    target: int = 0
    value: str = Field(default="", max_length=254)
    seconds: float = Field(default=0, ge=0, le=86400)
    prefs: dict = Field(default_factory=dict)


def verify_otp(secret, code, previous):
    if not re.fullmatch("[0-9]{6}", code.strip()):
        return None
    now = int(time.time() // 30)
    for step in (now, now - 1, now + 1):
        if step <= previous:
            continue
        mac = hmac.digest(base64.b32decode(secret), step.to_bytes(8, "big"), "sha1")
        offset = mac[-1] & 15
        expected = (
            int.from_bytes(mac[offset : offset + 4], "big") & 0x7FFFFFFF
        ) % 1000000
        if hmac.compare_digest(f"{expected:06}", code.strip()):
            return step
    return None


@app.get("/api/portal")
def portal(req: Request):
    with db() as con:
        u = user(req, con)
        uid = u["id"]
        result = {"me": public(u)}
        if u["role"] == "admin":
            result.update(
                accounts=rows(
                    con.execute(
                        "SELECT id,email,name,role,active,verified FROM accounts ORDER BY id DESC"
                    )
                ),
                audit=rows(
                    con.execute("SELECT event,at FROM audit ORDER BY id DESC LIMIT 200")
                ),
                settings=dict(con.execute("SELECT key,value FROM settings")),
                feedback=rows(
                    con.execute(
                        "SELECT id,body,at,resolved FROM feedback ORDER BY id DESC LIMIT 100"
                    )
                ),
                totals=dict(
                    con.execute(
                        "SELECT 'messages',count(*) FROM messages UNION ALL SELECT 'requests',count(*) FROM deliveries WHERE kind='help' UNION ALL SELECT 'sessions',count(*) FROM communication_sessions"
                    )
                ),
            )
            from .admin_ml import VERSION as ML_VERSION
            from .admin_ml import db_has_ml_tables

            metrics = storage.DATA / "metrics.json"
            by_version = {
                json.loads(f.read_text(encoding="utf8")).get("version")
                for f in sorted(
                    (storage.DATA / "models").glob("*/metrics.json"), reverse=True
                )
            }
            active_doc = json.loads(metrics.read_text(encoding="utf8")) if metrics.exists() else None
            if db_has_ml_tables(con):
                for row in con.execute("SELECT version FROM ml_models"):
                    if re.fullmatch(ML_VERSION, row["version"]):
                        by_version.add(row["version"])
                if active_doc is None:
                    active_row = con.execute(
                        "SELECT metadata_json FROM ml_models WHERE is_active=1 LIMIT 1"
                    ).fetchone()
                    if active_row:
                        active_doc = json.loads(active_row["metadata_json"])
            result["versions"] = sorted((v for v in by_version if v), reverse=True)
            result["metrics"] = active_doc
            return result
        is_owner = u["role"] == "user"
        col, other = ("owner", "carer") if is_owner else ("carer", "owner")
        result["links"] = rows(
            con.execute(
                f"SELECT a.id,a.name,a.email,l.accepted,l.allow_messages,l.allow_help FROM links l JOIN accounts a ON a.id=l.{other} WHERE l.{col}=? AND a.active=1",
                (uid,),
            )
        )
        result["deliveries"] = rows(
            con.execute(
                f"""SELECT d.*,a.name FROM deliveries d JOIN accounts a ON a.id=d.{other}
            JOIN links l ON l.owner=d.owner AND l.carer=d.carer WHERE d.{col}=? AND l.accepted=1 AND a.active=1 ORDER BY d.id DESC""",
                (uid,),
            )
        )
        if is_owner:
            retention = json.loads(u["prefs"]).get("historyRetention", 0)
            if type(retention) is int and retention in (7, 30, 90):
                con.execute(
                    "DELETE FROM messages WHERE owner=? AND at<?",
                    (uid, time.time() - retention * 86400),
                )
            result["totals"] = {
                "sessions": con.execute(
                    "SELECT count(*) FROM communication_sessions WHERE owner=?", (uid,)
                ).fetchone()[0]
            }
            from .admin_ml import db_has_ml_tables

            model = storage.DATA / "metrics.json"
            selected_model = (
                json.loads(model.read_text(encoding="utf8")).get("selected")
                if model.exists()
                else None
            )
            if selected_model is None and db_has_ml_tables(con):
                active_row = con.execute(
                    "SELECT metadata_json FROM ml_models WHERE is_active=1 LIMIT 1"
                ).fetchone()
                if active_row:
                    selected_model = json.loads(active_row["metadata_json"]).get("selected")
            result["model"] = selected_model
            result["sessions"] = rows(
                con.execute(
                    "SELECT started FROM communication_sessions WHERE owner=? AND started>? ORDER BY started DESC",
                    (uid, time.time() - 2592000),
                )
            )
            result["messages"] = rows(
                con.execute(
                    "SELECT * FROM messages WHERE owner=? ORDER BY id DESC", (uid,)
                )
            )
            result["practice"] = rows(
                con.execute(
                    "SELECT * FROM practice WHERE owner=? ORDER BY id DESC", (uid,)
                )
            )
        return result


@app.post("/api/action/{action}")
def change(action: str, p: Action, req: Request, background: BackgroundTasks):
    from .admin_accounts import POLICIES, require_policy

    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        u = user(req, con)
        uid = u["id"]
        if action in POLICIES:
            require_policy(con, action)
        if action == "preferences":
            prefs = p.prefs
            if prefs.get("historyRetention", 0) not in (0, 7, 30, 90):
                raise HTTPException(422, "Invalid retention period.")
            if len(json.dumps(prefs, ensure_ascii=False)) > 32000:
                raise HTTPException(422, "Preferences too large.")
            if (
                prefs.get("language", "en-US") not in ("en-US", "hi-IN", "mr-IN")
                or not isinstance(prefs.get("phrases", []), list)
                or any(
                    not isinstance(v, str) or len(v) > 120
                    for v in prefs.get("phrases", [])
                )
            ):
                raise HTTPException(422, "Invalid language or phrase list.")
            if "calibration" in prefs:
                try:
                    Calibration.parse(prefs["calibration"])
                except (ValueError, TypeError, AttributeError):
                    raise HTTPException(422, "Invalid calibration.")
            con.execute(
                "UPDATE accounts SET prefs=? WHERE id=?", (json.dumps(prefs), uid)
            )
        elif action == "start-session":
            user(req, con, "user")
            try:
                nonce = str(uuid.UUID(p.value))
            except ValueError:
                raise HTTPException(422, "Invalid session identifier.")
            con.execute(
                "INSERT INTO communication_sessions VALUES(?,?,?) ON CONFLICT(owner,nonce) DO NOTHING",
                (uid, nonce, time.time()),
            )
        elif action == "permission":
            user(req, con, "user")
            if p.value not in ("allow_help", "allow_messages") or p.text not in (
                "on",
                "off",
            ):
                raise HTTPException(422, "Invalid permission.")
            con.execute(
                f"UPDATE links SET {p.value}=? WHERE owner=? AND carer=?",
                (int(p.text == "on"), uid, p.target),
            )
        elif action == "favorite":
            user(req, con, "user")
            con.execute(
                "UPDATE messages SET favorite=? WHERE id=? AND owner=?",
                (int(p.value == "on"), p.target, uid),
            )
        elif action == "erase-history":
            user(req, con, "user")
            if p.value != "DELETE":
                raise HTTPException(422, "Confirm with DELETE.")
            con.execute("DELETE FROM messages WHERE owner=?", (uid,))
        elif action == "resolve-feedback":
            user(req, con, "admin")
            con.execute("UPDATE feedback SET resolved=1 WHERE id=?", (p.target,))
            audit(con, "Feedback resolved")
        elif action == "logout-all":
            con.execute("DELETE FROM sessions WHERE owner=?", (uid,))
        elif action == "delete-account":
            if u["role"] == "admin" or p.value.strip().lower() != u["email"]:
                raise HTTPException(
                    422, "Enter your account email to confirm deletion."
                )
            con.execute("DELETE FROM accounts WHERE id=?", (uid,))
        elif action == "profile" and p.text.strip():
            con.execute(
                "UPDATE accounts SET name=? WHERE id=?", (p.text.strip()[:80], uid)
            )
        elif action == "remove-link":
            if u["role"] == "user":
                con.execute(
                    "DELETE FROM links WHERE owner=? AND carer=?", (uid, p.target)
                )
            elif u["role"] == "caregiver":
                con.execute(
                    "DELETE FROM links WHERE carer=? AND owner=?", (uid, p.target)
                )
            else:
                raise HTTPException(403)
        elif action in ("save", "delete", "invite", "share", "help", "practice"):
            user(req, con, "user")
            if action in ("save", "share", "practice") and not p.text.strip():
                raise HTTPException(422, "Enter a message.")
            if action == "save":
                con.execute(
                    "INSERT INTO messages(owner,body,at) VALUES(?,?,?)",
                    (uid, p.text.strip(), time.time()),
                )
            elif action == "delete":
                con.execute(
                    "DELETE FROM messages WHERE owner=? AND id=?", (uid, p.target)
                )
            elif action == "invite":
                a = con.execute(
                    "SELECT id FROM accounts WHERE email=? AND active=1 AND verified=1 AND role='caregiver'",
                    (email_of(p.value),),
                ).fetchone()
                if not a:
                    raise HTTPException(404, "No verified caregiver with this email.")
                con.execute(
                    "INSERT INTO links(owner,carer) VALUES(?,?) ON CONFLICT(owner,carer) DO NOTHING", (uid, a[0])
                )
            elif action == "practice":
                con.execute(
                    "INSERT INTO practice(owner,target,answer,seconds,at) VALUES(?,?,?,?,?)",
                    (uid, p.value, p.text, p.seconds, time.time()),
                )
            else:
                if not con.execute(
                    "SELECT 1 FROM links JOIN accounts ON accounts.id=carer WHERE owner=? AND carer=? AND accepted=1 AND active=1 AND "
                    + ("allow_help" if action == "help" else "allow_messages")
                    + "=1",
                    (uid, p.target),
                ).fetchone():
                    raise HTTPException(403, "Choose an authorized caregiver.")
                delivery = con.execute(
                    "INSERT INTO deliveries(owner,carer,body,kind,at) VALUES(?,?,?,?,?) RETURNING id",
                    (
                        uid,
                        p.target,
                        p.text.strip() or "Please assist me.",
                        action,
                        time.time(),
                    ),
                )
                delivery_id=delivery.fetchone()[0]
                if action == "help":
                    background.add_task(notify_caregiver, delivery_id)
        elif action in ("accept", "ack"):
            user(req, con, "caregiver")
            if action == "accept":
                changed = con.execute(
                    "UPDATE links SET accepted=1 WHERE owner=? AND carer=? AND accepted=0",
                    (p.target, uid),
                )
                if changed.rowcount:
                    audit(con, f"Caregiver invitation accepted by account {uid} for user {p.target}")
            else:
                con.execute(
                    "UPDATE deliveries SET ack=1,acknowledged_at=coalesce(acknowledged_at,?) WHERE id=? AND carer=? AND kind='help'",
                    (time.time(), p.target, uid),
                )
        elif action in ("account-status", "system"):
            user(req, con, "admin")
            if action == "account-status":
                if p.value not in ("enable", "disable"):
                    raise HTTPException(422, "Choose enable or disable.")
                con.execute(
                    "UPDATE accounts SET active=? WHERE id=? AND role!='admin'",
                    (int(p.value == "enable"), p.target),
                )
                con.execute(
                    "DELETE FROM sessions WHERE owner=? AND owner IN (SELECT id FROM accounts WHERE active=0)",
                    (p.target,),
                )
                con.execute(
                    "DELETE FROM codes WHERE owner=? AND owner IN (SELECT id FROM accounts WHERE active=0)",
                    (p.target,),
                )
            else:
                con.execute(
                    "INSERT INTO settings VALUES('announcement',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                    (p.text[:400],),
                )
            audit(con, action + " by administrator " + str(uid))
        else:
            raise HTTPException(400, "Unknown action.")
    return {"ok": True}


@app.post("/api/translate")
def translate(p: Action, req: Request):
    from .translation import translate_text

    limit("translation:" + client_ip(req), 60, 60)
    return translate_text(p.text, p.value)


@app.post("/api/contact")
def contact(p: Action, req: Request):
    if not p.text.strip():
        raise HTTPException(422, "Enter feedback.")
    limit("contact:" + client_ip(req), 5, 600)
    with db() as con:
        con.execute("INSERT INTO feedback(body,at) VALUES(?,?)", (p.text, time.time()))
    return {"ok": True}


@app.get("/api/reports/audit.xlsx")
def report(req: Request):
    from .exports import audit_workbook

    with db() as con:
        user(req, con, "admin")
        return audit_workbook(
            rows(con.execute("SELECT event,at FROM audit ORDER BY id DESC"))
        )


@app.get("/api/account/export")
def export_personal_data(req: Request):
    from datetime import UTC, datetime

    with db() as con:
        u = user(req, con)
        uid = u["id"]
        is_owner = u["role"] == "user"
        col = "owner" if is_owner else "carer"
        other = "carer" if is_owner else "owner"
        payload = {
            "exported_at": datetime.now(UTC).isoformat(timespec="seconds"),
            "account": {
                "id": uid,
                "name": u["name"],
                "email": u["email"],
                "role": u["role"],
                "verified": u["verified"],
                "active": u["active"],
                "created_at": u["created_at"],
                "prefs": json.loads(u["prefs"]),
            },
            "messages": rows(
                con.execute("SELECT id,body,at,favorite FROM messages WHERE owner=? ORDER BY id DESC", (uid,))
            ) if is_owner else [],
            "practice": rows(
                con.execute("SELECT id,target,answer,seconds,at FROM practice WHERE owner=? ORDER BY id DESC", (uid,))
            ) if is_owner else [],
            "communication_sessions": rows(
                con.execute("SELECT nonce,started FROM communication_sessions WHERE owner=? ORDER BY started DESC", (uid,))
            ) if is_owner else [],
            "links": rows(
                con.execute(
                    f"SELECT a.id,a.name,a.email,l.accepted,l.allow_messages,l.allow_help FROM links l "
                    f"JOIN accounts a ON a.id=l.{other} WHERE l.{col}=?",
                    (uid,),
                )
            ),
            "deliveries": rows(
                con.execute(
                    f"SELECT d.id,d.kind,d.body,d.ack,d.at,d.acknowledged_at,a.name "
                    f"FROM deliveries d JOIN accounts a ON a.id=d.{other} WHERE d.{col}=? ORDER BY d.id DESC",
                    (uid,),
                )
            ),
            "research_trials": rows(
                con.execute(
                    "SELECT t.session_id,t.participant,t.consent_at,t.started_at,t.result_json,"
                    "CASE WHEN c.session_id IS NOT NULL THEN 1 ELSE 0 END AS aggregate_consented "
                    "FROM research_trials t LEFT JOIN research_aggregate_consents c "
                    "ON t.owner=c.owner AND t.session_id=c.session_id "
                    "WHERE t.owner=? ORDER BY t.started_at DESC",
                    (uid,),
                )
            ) if is_owner else [],
        }
    return Response(
        content=json.dumps(payload, ensure_ascii=False, indent=2),
        media_type="application/json; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="blinkvaani-personal-data.json"'},
    )


@app.get("/api/info")
def info(req: Request):
    with db() as con:
        token = req.cookies.get("blink_session", "")
        signed_in = bool(
            token
            and con.execute(
                "SELECT 1 FROM accounts a JOIN sessions s ON s.owner=a.id WHERE s.token=? AND s.expires>? AND a.active=1",
                (digest(token), time.time()),
            ).fetchone()
        )
        return {
            "morse": CODES,
            **admin_system.public_options(con),
            "signed_in": signed_in,
            "site_url": public_web.site_url(),
            "team_assets": public_web.asset_availability(),
            "analytics": {
                "cloudflare_token": os.getenv("BLINKVAANI_CF_ANALYTICS_TOKEN", "").strip(),
                "ga4_id": os.getenv("BLINKVAANI_GA4_ID", "").strip(),
            },
        }


@app.get("/api/health")
def health():
    from .mail import resend_ready, smtp_ready

    with db() as con:
        con.execute("SELECT count(*) FROM settings").fetchone()
    return {
        "api": "available",
        "database": "available",
        "database_backend": "PostgreSQL" if os.getenv("BLINKVAANI_POSTGRES_URL") else "SQLite",
        "email": "resend" if resend_ready() else "smtp" if smtp_ready() else "local-or-unset",
        "proxy_secret_required": bool(os.getenv("BLINKVAANI_PROXY_SECRET", "").strip()),
        "configured_hosts": sorted(public_web.configured_hosts()),
    }


@app.post("/api/admin/backup")
def make_backup(req: Request):
    from .maintenance import backup

    with db() as con:
        u = user(req, con, "admin")
    limit("backup:" + str(u["id"]), 4, 600)
    if os.getenv("BLINKVAANI_POSTGRES_URL"):
        raise HTTPException(409,"Use pg_dump to back up the configured PostgreSQL database.")
    path = backup()
    with db() as con:
        audit(con, "Local database backup created")
    return {"filename": path.name}


from .admin_accounts import router as admin_accounts_router
from .admin_analytics import router as admin_analytics_router
from .admin_ml import router as admin_ml_router

app.include_router(admin_system.router)
app.include_router(admin_accounts_router)
app.include_router(admin_analytics_router)
app.include_router(admin_ml_router)
app.include_router(history_router)
app.include_router(research_router)
app.websocket("/api/camera")(camera_route)
app.include_router(google_router)
app.include_router(public_web.router)
if (ROOT / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=ROOT / "assets"), name="assets")
app.mount(
    "/",
    StaticFiles(directory=ROOT / "frontend" / "public", html=True),
    name="interface",
)
