import argparse
import asyncio
import base64
import getpass
import os
import secrets
import time
from pathlib import Path


def _load_dotenv():
    env_file = Path(__file__).resolve().parents[1] / ".env"
    if not env_file.is_file():
        return
    for raw in env_file.read_text(encoding="utf8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key:
            os.environ.setdefault(key, value)


def main():
    _load_dotenv()
    parser = argparse.ArgumentParser(description="BlinkVaani AI")
    parser.add_argument(
        "command", choices=["serve", "admin", "stop"], nargs="?", default="serve"
    )
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument(
        "--open-browser",
        action="store_true",
        help="Open the local service in a browser, reusing its running instance",
    )
    parser.add_argument(
        "--totp",
        action="store_true",
        help="Enroll the new administrator in authenticator verification",
    )
    parser.add_argument(
        "--local-mail",
        action="store_true",
        help="Show development email codes in the local terminal",
    )
    args = parser.parse_args()
    from .service import request_stop, serve

    if args.command == "stop":
        try:
            request_stop()
        except RuntimeError as exc:
            parser.exit(1, str(exc) + "\n")
        return
    if args.command == "admin":
        from .api import email_of, password_of
        from .storage import db, init

        init()
        email = email_of(input("Administrator email: "))
        password = password_of(getpass.getpass("New password (10+ characters): "))
        secret = (
            base64.b32encode(secrets.token_bytes(20)).decode() if args.totp else None
        )
        if secret:
            from .api import verify_otp

            print("Enter this manual setup key in your authenticator:", secret)
            if (
                verify_otp(
                    secret, getpass.getpass("Confirm current six-digit code: "), -1
                )
                is None
            ):
                raise SystemExit("Enrollment cancelled. Invalid authenticator code.")
        with db() as con:
            con.execute(
                "INSERT INTO accounts(email,name,role,password,verified,otp_secret,created_at) VALUES(?,'Administrator','admin',?,1,?,?)",
                (email, password, secret, time.time()),
            )
        print("Administrator created.")
    else:
        if args.local_mail:
            os.environ["BLINKVAANI_LOCAL_MAIL"] = "1"
        try:
            asyncio.run(serve(args.port, open_browser=args.open_browser))
        except RuntimeError as exc:
            parser.exit(1, str(exc) + "\n")


if __name__ == "__main__":
    main()
