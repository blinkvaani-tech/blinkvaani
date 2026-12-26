"""Configured HTTPS (Resend) or TLS SMTP email delivery. Notification emails omit private messages."""

import json
import os
import smtplib
import ssl
from email.message import EmailMessage

import httpx

from .storage import audit, db


class DeliveryError(RuntimeError):
    """Raised when no configured email relay succeeds."""


def _env(name: str) -> str:
    value = os.getenv(name, "").strip().strip('"').strip("'").strip()
    if not value:
        return ""
    if (value.startswith("<") and value.endswith(">")) or value in {
        "re_replace_with_api_key",
        "replace-with-api-key",
    }:
        return ""
    return value


def resend_ready() -> bool:
    return bool(_env("BLINKVAANI_RESEND_API_KEY") and _env("BLINKVAANI_FROM"))


def smtp_ready() -> bool:
    return bool(_env("BLINKVAANI_SMTP") and _env("BLINKVAANI_FROM"))


def relay_ready() -> bool:
    return resend_ready() or smtp_ready()


def deliver_resend(address: str, subject: str, body: str) -> None:
    api_key = _env("BLINKVAANI_RESEND_API_KEY")
    sender = _env("BLINKVAANI_FROM")
    if not api_key or not sender:
        raise DeliveryError("Configure Resend API key and sender settings.")
    try:
        resp = httpx.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "from": sender,
                "to": [address],
                "subject": subject,
                "text": body,
            },
            timeout=12.0,
            follow_redirects=False,
        )
        resp.raise_for_status()
    except httpx.HTTPStatusError as exc:
        code = exc.response.status_code if exc.response is not None else "?"
        reason = ""
        try:
            payload = exc.response.json()
            reason = str(payload.get("message") or "")[:120] if isinstance(payload, dict) else ""
        except (AttributeError, TypeError, ValueError):
            reason = ""
        print(
            f"Resend delivery failed (HTTP {code}){': ' + reason if reason else ''}",
            flush=True,
        )
        raise DeliveryError("Resend email delivery failed.") from exc
    except (httpx.HTTPError, KeyError, ValueError) as exc:
        raise DeliveryError("Resend email delivery failed.") from exc


def deliver_smtp(address: str, subject: str, body: str) -> None:
    sender = _env("BLINKVAANI_FROM")
    host = _env("BLINKVAANI_SMTP")
    smtp_user = _env("BLINKVAANI_SMTP_USER")
    smtp_password = _env("BLINKVAANI_SMTP_PASSWORD")
    if not host or not sender:
        raise DeliveryError("Configure SMTP relay and sender settings.")
    message = EmailMessage()
    message["From"] = sender
    message["To"] = address
    message["Subject"] = subject
    message.set_content(body)
    try:
        with smtplib.SMTP(
            host,
            int(os.getenv("BLINKVAANI_PORT", "587").strip() or "587"),
            timeout=12,
        ) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            if smtp_user:
                smtp.login(
                    smtp_user,
                    smtp_password,
                )
            smtp.send_message(message)
    except (KeyError, ValueError, OSError, smtplib.SMTPException) as exc:
        raise DeliveryError("SMTP email delivery failed.") from exc


def select_provider(mail_mode: str = "automatic") -> str | None:
    if mail_mode == "resend":
        return "resend" if resend_ready() else None
    if mail_mode == "smtp":
        return "smtp" if smtp_ready() else None
    if mail_mode == "local":
        return None
    if resend_ready():
        return "resend"
    if smtp_ready():
        return "smtp"
    return None


def deliver(address: str, subject: str, body: str, mail_mode: str = "automatic") -> None:
    provider = select_provider(mail_mode)
    if provider == "resend":
        deliver_resend(address, subject, body)
    elif provider == "smtp":
        deliver_smtp(address, subject, body)
    else:
        raise DeliveryError("Configure Resend HTTPS API or SMTP relay settings.")


def notify_caregiver(delivery_id):
    if not relay_ready():
        return
    from .admin_system import config

    with db() as con:
        settings = config(con)
        if not settings.caregiver_mail or settings.mail_mode == "local":
            return
        row = con.execute(
            "SELECT a.email,a.prefs FROM deliveries d JOIN accounts a ON a.id=d.carer "
            "JOIN links l ON l.owner=d.owner AND l.carer=d.carer "
            "WHERE d.id=? AND d.kind='help' AND d.ack=0 AND a.active=1 AND l.accepted=1 AND l.allow_help=1",
            (delivery_id,),
        ).fetchone()
    if not row or json.loads(row["prefs"]).get("emailAlerts") is not True:
        return
    try:
        deliver(
            row["email"],
            "BlinkVaani assistance notification",
            "Open your BlinkVaani caregiver dashboard to review a new assistance request.",
            mail_mode=settings.mail_mode,
        )
    except DeliveryError:
        with db() as con:
            audit(con, "Assistance notification email failed; request available in app")
