"""Google OpenID Connect direct sign-in and account linking for verified non-administrator accounts."""

import base64
import hashlib
import hmac
import importlib.util
import json
import os
import re
import secrets
import time
from typing import Literal
from urllib.parse import urlencode, urlsplit

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import RedirectResponse

from .storage import audit, db, digest

router = APIRouter(prefix="/api/google")
CALLBACK = "/api/google/callback"
COOKIE = "blink_google_flow"


def config():
    client = os.getenv("BLINKVAANI_GOOGLE_CLIENT_ID")
    secret = os.getenv("BLINKVAANI_GOOGLE_CLIENT_SECRET")
    uri = os.getenv("BLINKVAANI_GOOGLE_REDIRECT_URI", "")
    parsed = urlsplit(uri)
    if (
        not client
        or not secret
        or parsed.path != CALLBACK
        or parsed.query
        or parsed.fragment
        or parsed.username
        or parsed.password
    ):
        return None
    if parsed.scheme != "https" and not (
        parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1", "::1")
    ):
        return None
    try:
        if not (
            importlib.util.find_spec("google.oauth2.id_token")
            and importlib.util.find_spec("google.auth.transport.requests")
        ):
            return None
    except ModuleNotFoundError:
        return None
    return client, secret, uri


def request_host(req: Request) -> str:
    forwarded = req.headers.get("x-blinkvaani-forwarded-host", "").strip()
    proxy_secret = os.getenv("BLINKVAANI_PROXY_SECRET", "").strip()
    if forwarded and (
        not proxy_secret
        or hmac.compare_digest(
            req.headers.get("x-blinkvaani-proxy-secret", "").strip(), proxy_secret
        )
    ):
        from . import public_web

        if forwarded.split(":")[0].lower() in public_web.configured_hosts():
            return forwarded
    return req.headers.get("host") or ""


@router.get("/status")
def status(req: Request):
    configured = config()
    return {
        "enabled": bool(
            configured and urlsplit(configured[2]).netloc.lower() == request_host(req).lower()
        )
    }


@router.post("/start")
def start(
    req: Request,
    res: Response,
    link: bool = False,
    role: Literal["user", "caregiver"] = "user",
):
    from .api import client_ip, limit, user

    cfg = config()
    if not cfg or urlsplit(cfg[2]).netloc.lower() != request_host(req).lower():
        raise HTTPException(503, "Google sign-in is unavailable on this address.")
    limit("google-start:" + client_ip(req), 30, 600)
    state, browser, nonce, verifier = [secrets.token_urlsafe(32) for _ in range(4)]
    with db() as con:
        session = None
        if link:
            u = user(req, con)
            if not u["verified"] or u["role"] == "admin":
                raise HTTPException(403, "This account cannot link Google sign-in.")
            session = digest(req.cookies["blink_session"])
        con.execute("DELETE FROM google_attempts WHERE expires<=?", (time.time(),))
        con.execute(
            "INSERT INTO google_attempts(state,browser,nonce,verifier,expires,link_session,role) VALUES(?,?,?,?,?,?,?)",
            (
                digest(state),
                digest(browser),
                nonce,
                verifier,
                time.time() + 300,
                session,
                role,
            ),
        )
    res.set_cookie(
        COOKIE,
        browser,
        max_age=300,
        path=CALLBACK,
        httponly=True,
        samesite="lax",
        secure=cfg[2].startswith("https://"),
    )
    challenge = (
        base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest())
        .decode()
        .rstrip("=")
    )
    return {
        "url": "https://accounts.google.com/o/oauth2/v2/auth?"
        + urlencode(
            {
                "client_id": cfg[0],
                "redirect_uri": cfg[2],
                "response_type": "code",
                "scope": "openid email profile",
                "state": state,
                "nonce": nonce,
                "code_challenge": challenge,
                "code_challenge_method": "S256",
                "prompt": "select_account",
            }
        )
    }


def verified_claims(code, verifier, cfg):
    import requests
    from google.auth.exceptions import GoogleAuthError
    from google.auth.transport.requests import Request as GoogleRequest
    from google.oauth2.id_token import verify_oauth2_token

    try:
        with requests.Session() as http:
            result = http.post(
                "https://oauth2.googleapis.com/token",
                timeout=10,
                allow_redirects=False,
                data={
                    "code": code,
                    "client_id": cfg[0],
                    "client_secret": cfg[1],
                    "redirect_uri": cfg[2],
                    "grant_type": "authorization_code",
                    "code_verifier": verifier,
                },
            )
            result.raise_for_status()
            return verify_oauth2_token(
                result.json()["id_token"], GoogleRequest(session=http), cfg[0]
            )
    except (requests.RequestException, GoogleAuthError, ValueError, KeyError) as exc:
        raise HTTPException(
            403, "Google sign-in could not be verified. Restart sign-in."
        ) from exc


@router.get("/callback")
def callback(req: Request, state: str = "", code: str = ""):
    cfg = config()
    if not cfg or urlsplit(cfg[2]).netloc.lower() != request_host(req).lower():
        raise HTTPException(403, "Google sign-in unavailable.")
    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        a = con.execute(
            "SELECT * FROM google_attempts WHERE state=? AND browser=? AND expires>?",
            (digest(state), digest(req.cookies.get(COOKIE, "")), time.time()),
        ).fetchone()
        if not a:
            raise HTTPException(
                400, "Sign-in expired. Return to BlinkVaani to restart."
            )
        con.execute("DELETE FROM google_attempts WHERE state=?", (digest(state),))
    if not code:
        raise HTTPException(400, "Google sign-in cancelled.")
    claims = verified_claims(code, a["verifier"], cfg)
    subject = claims.get("sub")
    if not (
        isinstance(subject, str)
        and 0 < len(subject) <= 255
        and claims.get("email_verified") is True
        and hmac.compare_digest(
            str(claims.get("nonce", "")).encode(), a["nonce"].encode()
        )
    ):
        raise HTTPException(403, "Google sign-in verification failed.")
    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        if a["link_session"]:
            u = con.execute(
                "SELECT a.* FROM accounts a JOIN sessions s ON s.owner=a.id WHERE s.token=? AND s.expires>? AND a.active=1 AND a.verified=1 AND a.role!='admin'",
                (a["link_session"], time.time()),
            ).fetchone()
            if not u or u["email"] != str(claims.get("email", "")).strip().lower():
                raise HTTPException(
                    403,
                    "Choose the Google email belonging to your verified BlinkVaani account.",
                )
            con.execute(
                "INSERT INTO google_identities(subject,owner) VALUES(?,?) ON CONFLICT DO NOTHING",
                (subject, u["id"]),
            )
            linked = con.execute(
                "SELECT owner FROM google_identities WHERE subject=?", (subject,)
            ).fetchone()
            if not linked or linked[0] != u["id"]:
                raise HTTPException(409, "Google identity already linked.")
        else:
            u = con.execute(
                "SELECT a.* FROM accounts a JOIN google_identities g ON g.owner=a.id WHERE g.subject=? AND a.active=1 AND a.verified=1 AND a.role!='admin'",
                (subject,),
            ).fetchone()
            if not u:
                verified_email = str(claims.get("email", "")).strip().lower()
                existing = (
                    con.execute(
                        "SELECT id FROM accounts WHERE email=?",
                        (verified_email,),
                    ).fetchone()
                    if verified_email
                    else None
                )
                if existing:
                    raise HTTPException(
                        403,
                        "Sign in with your password first and link Google in Settings.",
                    )
                from . import admin_system
                from .api import email_of, password_of

                if admin_system.config(con).maintenance:
                    raise HTTPException(
                        503,
                        "Maintenance is active. New registrations are temporarily paused.",
                    )
                clean_email = email_of(verified_email)
                acct_role = a["role"] if a["role"] in ("user", "caregiver") else "user"
                raw_name = re.sub(
                    r"[\x00-\x1f\x7f]", "", str(claims.get("name") or "")
                ).strip()[:80]
                display_name = raw_name or clean_email.split("@")[0][:80]
                added = con.execute(
                    "INSERT INTO accounts(email,name,role,password,verified,active,created_at) VALUES(?,?,?,?,1,1,?) RETURNING id",
                    (
                        clean_email,
                        display_name,
                        acct_role,
                        password_of(secrets.token_urlsafe(24)),
                        time.time(),
                    ),
                ).fetchone()[0]
                con.execute(
                    "INSERT INTO google_identities(subject,owner) VALUES(?,?) ON CONFLICT DO NOTHING",
                    (subject, added),
                )
                u = con.execute("SELECT * FROM accounts WHERE id=?", (added,)).fetchone()
                audit(
                    con,
                    f"Direct Google sign-in created verified {acct_role} account {added}",
                )
        if u["role"] == "caregiver":
            destination = "Caregiver%20dashboard"
        elif json.loads(u["prefs"] or "{}"):
            destination = "Dashboard"
        else:
            destination = "Onboarding"
        resp = RedirectResponse("/#" + destination, status_code=303)
        if not a["link_session"]:
            token = secrets.token_urlsafe(32)
            con.execute(
                "INSERT INTO sessions VALUES(?,?,?)",
                (digest(token), u["id"], time.time() + 86400),
            )
            resp.set_cookie(
                "blink_session",
                token,
                httponly=True,
                samesite="strict",
                secure=cfg[2].startswith("https://"),
            )
        resp.delete_cookie(COOKIE, path=CALLBACK)
        return resp


@router.post("/unlink")
def unlink(req: Request):
    from .api import user

    with db() as con:
        u = user(req, con)
        con.execute("DELETE FROM google_identities WHERE owner=?", (u["id"],))
    return {"ok": True}
