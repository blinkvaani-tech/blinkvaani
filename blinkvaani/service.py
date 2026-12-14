"""Coordinate local service shutdown and offline database restoration."""

import asyncio
import hmac
import http.client
import json
import os
import re
import secrets
import sys
import time
import webbrowser
from contextlib import contextmanager, suppress

from . import storage


class ServiceInUse(RuntimeError):
    pass


PROBE = "/api/service-instance"
TOKEN = re.compile(r"[0-9a-f]{32}")


@contextmanager
def exclusive_service():
    storage.DATA.mkdir(parents=True, exist_ok=True)
    lock = (storage.DATA / "service.lock").open("a+b")
    try:
        if lock.tell() == 0:
            lock.write(b"0")
            lock.flush()
        lock.seek(0)
        try:
            if sys.platform == "win32":
                import msvcrt

                msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl

                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as exc:
            raise ServiceInUse(
                "This data directory is in use. Stop its BlinkVaani service first."
            ) from exc
        yield
    finally:
        lock.close()


def _state():
    try:
        value = json.loads((storage.DATA / "service.json").read_bytes())
        token, port = value["token"], value["port"]
        if isinstance(token, str) and TOKEN.fullmatch(token) and type(port) is int and 0 < port < 65536:
            return token, port
    except (OSError, ValueError, TypeError, KeyError):
        pass
    return None


def _proof(token, nonce):
    return hmac.digest(bytes.fromhex(token), nonce.encode("ascii"), "sha256").hex()


def _active_instance():
    state = _state()
    if state is None:
        return None
    token, port = state
    nonce = secrets.token_hex(16)
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=0.6)
    try:
        conn.request("GET", PROBE, headers={"X-BlinkVaani-Challenge": nonce})
        response = conn.getresponse()
        if response.status == 200 and hmac.compare_digest(response.read(65), _proof(token, nonce).encode()):
            return state
    except (OSError, http.client.HTTPException):
        pass
    finally:
        conn.close()
    return None


def _announce(port, open_browser):
    url = f"http://127.0.0.1:{port}"
    print(f"Open {url}", flush=True)
    if open_browser and os.getenv("BLINKVAANI_NO_BROWSER") != "1":
        try:
            webbrowser.open(url, new=2)
        except (OSError, webbrowser.Error):
            print("Open the address above in your browser.", flush=True)


async def _run(port, open_browser):
    import uvicorn
    from starlette.responses import PlainTextResponse
    from starlette.routing import Route

    from .admin_system import apply_scheduled_restore
    from .api import app

    apply_scheduled_restore()

    token = secrets.token_hex(16)
    marker = storage.DATA / "service.json"
    pending = marker.with_suffix(".tmp")
    stop = storage.DATA / ("stop-" + token)
    marker.unlink(missing_ok=True)

    async def identity(request):
        nonce = request.headers.get("X-BlinkVaani-Challenge", "")
        if not TOKEN.fullmatch(nonce):
            return PlainTextResponse("", status_code=400)
        return PlainTextResponse(_proof(token, nonce))

    route = Route(PROBE, identity, methods=["GET"])
    app.router.routes.insert(0, route)
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port,
                            proxy_headers=False, access_log=False, timeout_graceful_shutdown=10))

    async def watch():
        while not server.started:
            await asyncio.sleep(0.1)
        bound_port = server.servers[0].sockets[0].getsockname()[1]
        pending.write_text(json.dumps({"token": token, "pid": os.getpid(), "port": bound_port}))
        pending.replace(marker)
        await asyncio.to_thread(_announce, bound_port, open_browser)
        while not server.should_exit:
            if stop.exists():
                server.should_exit = True
                return
            await asyncio.sleep(0.2)

    watcher = asyncio.create_task(watch())
    try:
        await server.serve()
        if not server.started:
            raise RuntimeError("BlinkVaani could not start. Check the startup log above.")
    finally:
        watcher.cancel()
        with suppress(asyncio.CancelledError):
            await watcher
        app.router.routes.remove(route)
        marker.unlink(missing_ok=True)
        pending.unlink(missing_ok=True)
        stop.unlink(missing_ok=True)


async def serve(port, open_browser=False):
    deadline = time.monotonic() + 20
    while True:
        try:
            with exclusive_service():
                await _run(port, open_browser)
            return
        except ServiceInUse:
            if not open_browser:
                raise
        state = await asyncio.to_thread(_active_instance)
        if state is not None:
            await asyncio.to_thread(_announce, state[1], True)
            return
        if time.monotonic() >= deadline:
            raise RuntimeError("The data directory is busy. Could not verify a running BlinkVaani instance.")
        await asyncio.sleep(0.1)


def request_stop():
    deadline = time.monotonic() + 20
    while True:
        try:
            with exclusive_service():
                print("No managed BlinkVaani service is running.")
                return
        except ServiceInUse:
            state = _active_instance()
        if state is not None:
            break
        if time.monotonic() >= deadline:
            raise RuntimeError("The data directory is busy. Could not verify a running BlinkVaani instance.")
        time.sleep(0.1)

    (storage.DATA / ("stop-" + state[0])).touch()
    deadline = time.monotonic() + 20
    while time.monotonic() < deadline:
        try:
            with exclusive_service():
                break
        except ServiceInUse:
            current = _state()
            if current is not None and current != state:
                break
        time.sleep(0.1)
    else:
        raise RuntimeError("BlinkVaani is still shutting down. Check its terminal and try again.")
    print("The local BlinkVaani service has stopped.")
