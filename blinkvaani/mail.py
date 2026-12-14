"""Configured TLS mail relay. Notification emails contain no private message content."""

import json
import os
import smtplib
import ssl
from email.message import EmailMessage

from .storage import audit, db


def deliver(address, subject, body):
    message = EmailMessage()
    message["From"] = os.environ["BLINKVAANI_FROM"]
    message["To"] = address
    message["Subject"] = subject
    message.set_content(body)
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


def notify_caregiver(delivery_id):
    if not os.getenv("BLINKVAANI_SMTP"):
        return
    from .admin_system import config
    with db() as con:
        settings = config(con)
        if not settings.caregiver_mail or settings.mail_mode == "local":
            return
        row = con.execute(
            "SELECT a.email,a.prefs FROM deliveries d JOIN accounts a ON a.id=d.carer JOIN links l ON l.owner=d.owner AND l.carer=d.carer WHERE d.id=? AND d.kind='help' AND d.ack=0 AND a.active=1 AND l.accepted=1 AND l.allow_help=1",
            (delivery_id,),
        ).fetchone()
    if not row or json.loads(row["prefs"]).get("emailAlerts") is not True:
        return
    try:
        deliver(
            row["email"],
            "BlinkVaani assistance notification",
            "Open your BlinkVaani caregiver dashboard to review a new assistance request.",
        )
    except (KeyError, ValueError, OSError, smtplib.SMTPException):
        with db() as con:
            audit(con, "Assistance notification email failed; request available in app")
