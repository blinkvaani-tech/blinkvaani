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


def resend_ready() -> bool:
    return bool(os.getenv("BLINKVAANI_RESEND_API_KEY") and os.getenv("BLINKVAANI_FROM"))


def smtp_ready() -> bool:
    return bool(os.getenv("BLINKVAANI_SMTP") and os.getenv("BLINKVAANI_FROM"))


def relay_ready() -> bool:
    return resend_ready() or smtp_ready()


def deliver_resend(address: str, subject: str, body: str) -> None:
    api_key = os.environ["BLINKVAANI_RESEND_API_KEY"]
    sender = os.environ["BLINKVAANI_FROM"]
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
    except (httpx.HTTPError, KeyError, ValueError) as exc:
        raise DeliveryError("Resend email delivery failed.") from exc


def deliver_smtp(address: str, subject: str, body: str) -> None:
    message = EmailMessage()
    message["From"] = os.environ["BLINKVAANI_FROM"]
    message["To"] = address
    message["Subject"] = subject
    message.set_content(body)
    try:
        with smtplib.SMTP(
            os.environ["BLINKVAANI_SMTP"],
            int(os.getenv("BLINKVAANI_PORT", "587")),
            timeout=12,
        ) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            if os.getenv("BLINKVAANI_SMTP_USER"):
                smtp.login(
                    os.environ["BLINKVAANI_SMTP_USER"],
                    os.environ["BLINKVAANI_SMTP_PASSWORD"],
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
