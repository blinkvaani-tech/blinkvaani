"""Optional local LibreTranslate adapter for English, Hindi and Marathi."""

import json
import os
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

from fastapi import HTTPException


class LocalOnly(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def translate_text(text, language):
    server = os.getenv("BLINKVAANI_TRANSLATOR", "")
    if not server:
        raise HTTPException(
            503,
            "Free-text translation needs a local LibreTranslate service. Standard quick phrases translate offline.",
        )
    url = urlsplit(server)
    if url.hostname not in {"localhost", "127.0.0.1", "::1"} or url.scheme != "http":
        raise HTTPException(503, "Configure a loopback HTTP translation service.")
    if language not in {"en", "hi", "mr"} or not text.strip():
        raise HTTPException(422, "Choose a supported language and enter text.")
    request = Request(
        server.rstrip("/") + "/translate",
        data=json.dumps(
            {"q": text, "source": "auto", "target": language, "format": "text"}
        ).encode(),
        headers={"Content-Type": "application/json"},
    )
    try:
        with build_opener(ProxyHandler({}), LocalOnly()).open(
            request, timeout=12
        ) as response:
            value = json.load(response)["translatedText"]
        if not isinstance(value, str) or not value:
            raise ValueError()
        return {"text": value}
    except (URLError, OSError, ValueError, KeyError) as exc:
        raise HTTPException(
            503,
            "The local translator could not translate this language pair. Check its installed models.",
        ) from exc
