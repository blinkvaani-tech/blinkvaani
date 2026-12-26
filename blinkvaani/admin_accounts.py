"""Account administration with owner consent and role-scoped security records."""

import time
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, Field

from .storage import audit, db, rows

router = APIRouter(prefix="/api", tags=["Account administration"])
POLICIES = {
    "invite": ("role_user_invite", "Users can send new caregiver invitations"),
    "share": ("role_user_share", "Users can share new messages with authorized caregivers"),
    "accept": ("role_caregiver_accept", "Caregivers can accept pending invitations"),
}


def require_policy(con, action):
    key, _ = POLICIES[action]
    row = con.execute("SELECT value FROM settings WHERE key=?", (key,)).fetchone()
    if row and row[0] == "off":
        raise HTTPException(403, "Your administrator has disabled this operation.")


def identity(req, con, role=None):
    from .api import user

    return user(req, con, role)


def target_account(con, account_id, managed_only=True):
    row = con.execute(
        "SELECT id,email,role,verified,active FROM accounts WHERE id=?", (account_id,)
    ).fetchone()
    if not row:
        raise HTTPException(404, "This account no longer exists.")
    if managed_only and row["role"] not in ("user", "caregiver"):
        raise HTTPException(403, "This operation is available for users and caregivers.")
    return row


def log_change(con, admin, description):
    audit(con, f"Administrator {admin['id']}: {description}")


@router.get("/admin/accounts")
def accounts(
    req: Request,
    role: Literal["user", "caregiver", "all"] = "all",
    search: str = Query("", max_length=150),
    page: int = Query(1, ge=1, le=1000000),
    sessions_only: bool = False,
):
    with db() as con:
        identity(req, con, "admin")
        clauses, args = [], []
        if role != "all":
            clauses.append("a.role=?")
            args.append(role)
        if search.strip():
            term = "%" + search.strip().lower().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%"
            clauses.append("(lower(a.name) LIKE ? ESCAPE '!' OR lower(a.email) LIKE ? ESCAPE '!')")
            args.extend([term, term])
        now = time.time()
        if sessions_only:
            clauses.append("EXISTS(SELECT 1 FROM sessions s WHERE s.owner=a.id AND s.expires>?)")
            args.append(now)
        where = " WHERE " + " AND ".join(clauses) if clauses else ""
        total = con.execute("SELECT count(*) FROM accounts a" + where, args).fetchone()[0]
        items = rows(con.execute(
            """SELECT a.id,a.name,a.email,a.role,a.active,a.verified,a.created_at,
                      d.requested_at,
                      (SELECT count(*) FROM sessions s WHERE s.owner=a.id AND s.expires>?) AS sessions
               FROM accounts a LEFT JOIN deletion_requests d ON d.owner=a.id"""
            + where + " ORDER BY a.id DESC LIMIT 30 OFFSET ?",
            [now, *args, (page - 1) * 30],
        ))
        return {"items": items, "total": total, "page_size": 30}


class AccountEdit(BaseModel):
    action: Literal["activate", "suspend", "verify", "recover", "revoke-sessions", "delete"]
    authorized_at: float | None = None


@router.post("/admin/accounts/{account_id}")
def edit_account(req: Request, account_id: int, change: AccountEdit):
    from .api import send_code

    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        admin = identity(req, con, "admin")
        operation = change.action
        target = target_account(con, account_id, managed_only=operation != "revoke-sessions")
        if operation == "revoke-sessions":
            if account_id == admin["id"]:
                raise HTTPException(409, "Use Sign out to close your own session.")
            con.execute("DELETE FROM sessions WHERE owner=?", (account_id,))
            result = "Sessions revoked"
        elif operation in ("activate", "suspend"):
            active = int(operation == "activate")
            con.execute("UPDATE accounts SET active=? WHERE id=?", (active, account_id))
            if not active:
                con.execute("DELETE FROM sessions WHERE owner=?", (account_id,))
                con.execute("DELETE FROM codes WHERE owner=?", (account_id,))
            result = "Account activated" if active else "Account suspended"
        elif operation in ("verify", "recover"):
            if not target["active"]:
                raise HTTPException(409, "Activate this account before sending a code.")
            if operation == "verify" and target["verified"]:
                raise HTTPException(409, "This account is already verified.")
            purpose = "verify" if operation == "verify" else "reset"
            code = con.execute("SELECT expires FROM codes WHERE owner=? AND purpose=?",
                               (account_id, purpose)).fetchone()
            if code and code[0] > time.time() + 840:
                raise HTTPException(429, "A code was just issued. Wait one minute before resending.")
            send_code(con, target, purpose)
            result = "Verification code issued" if purpose == "verify" else "Recovery code issued"
        else:
            consent = con.execute("SELECT requested_at FROM deletion_requests WHERE owner=?",
                                  (account_id,)).fetchone()
            if not consent or change.authorized_at != consent[0]:
                raise HTTPException(409, "Current authorization from the account owner is required.")
            con.execute("DELETE FROM accounts WHERE id=?", (account_id,))
            result = "Authorized account deletion completed"
        log_change(con, admin, f"{result} for account {account_id}")
        return {"notice": result + "."}


def consenting_user(req, con):
    owner = identity(req, con)
    if owner["role"] not in ("user", "caregiver"):
        raise HTTPException(403, "Only users and caregivers may request account deletion.")
    return owner


class ConsentChange(BaseModel):
    authorize: bool
    email: str = Field(default="", max_length=254)


@router.get("/account/deletion-request")
def read_consent(req: Request):
    with db() as con:
        owner = consenting_user(req, con)
        row = con.execute("SELECT requested_at FROM deletion_requests WHERE owner=?",
                          (owner["id"],)).fetchone()
        return {"requested_at": row[0] if row else None}


@router.post("/account/deletion-request")
def set_consent(req: Request, change: ConsentChange):
    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        owner = consenting_user(req, con)
        if change.authorize:
            if change.email.strip().lower() != owner["email"]:
                raise HTTPException(422, "Enter your own account email to authorize deletion.")
            con.execute(
                "INSERT INTO deletion_requests(owner,requested_at) VALUES(?,?) ON CONFLICT(owner) DO NOTHING",
                (owner["id"], time.time()),
            )
        else:
            con.execute("DELETE FROM deletion_requests WHERE owner=?", (owner["id"],))
        status = "authorized" if change.authorize else "withdrawn"
        audit(con, f"Account deletion {status} by owner {owner['id']}")
        return {"notice": "Deletion request updated."}


@router.get("/admin/connections")
def connections(req: Request):
    with db() as con:
        identity(req, con, "admin")
        return {"items": rows(con.execute(
            """SELECT l.owner,l.carer,l.accepted,l.allow_messages,l.allow_help,
                      u.name AS owner_name,c.name AS carer_name
               FROM links l JOIN accounts u ON u.id=l.owner JOIN accounts c ON c.id=l.carer
               ORDER BY l.accepted,u.name,c.name,l.owner,l.carer"""
        ))}


@router.post("/admin/connections/{owner}/{carer}/revoke")
def revoke_connection(req: Request, owner: int, carer: int):
    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        admin = identity(req, con, "admin")
        removed = con.execute("DELETE FROM links WHERE owner=? AND carer=?", (owner, carer))
        if not removed.rowcount:
            raise HTTPException(404, "This connection no longer exists.")
        log_change(con, admin, f"Revoked connection from user {owner} to caregiver {carer}")
        return {"notice": "Connection revoked."}


@router.get("/admin/access-policy")
def access_policy(req: Request):
    with db() as con:
        identity(req, con, "admin")
        settings = dict(con.execute("SELECT key,value FROM settings"))
        return {"items": [{"key": action, "label": label, "enabled": settings.get(key) != "off"}
                          for action, (key, label) in POLICIES.items()]}


class PolicyChange(BaseModel):
    enabled: bool


@router.post("/admin/access-policy/{action}")
def change_policy(req: Request, action: str, change: PolicyChange):
    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        admin = identity(req, con, "admin")
        if action not in POLICIES:
            raise HTTPException(404, "Unknown role permission.")
        key, _ = POLICIES[action]
        value = "on" if change.enabled else "off"
        con.execute("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                    (key, value))
        log_change(con, admin, f"Set {key} to {value}")
        return {"notice": "Role permission saved."}


@router.get("/admin/security-log")
def security_log(req: Request, failed_only: bool = False, page: int = Query(1, ge=1, le=1000000)):
    with db() as con:
        identity(req, con, "admin")
        prefix = "Sign-in failed%"
        predicate = " WHERE event LIKE ?" if failed_only else ""
        filter_args = [prefix] if failed_only else []
        entries = rows(
            con.execute(
                "SELECT id,event,at FROM audit" + predicate + " ORDER BY id DESC LIMIT 30 OFFSET ?",
                (*filter_args, (page - 1) * 30),
            )
        )
        total = con.execute("SELECT count(*) FROM audit" + predicate, filter_args).fetchone()[0]
        failed = con.execute(
            "SELECT count(*) FROM audit WHERE event LIKE ? AND at>=?",
            (prefix, time.time() - 86400),
        ).fetchone()[0]
        return {"items": entries, "total": total, "page_size": 30, "failed_24h": failed}
