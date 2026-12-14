import json
import os
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from unittest.mock import patch

from blinkvaani import service, storage


class LauncherTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name)
        self.env = dict(os.environ, BLINKVAANI_DATA=temp.name, BLINKVAANI_NO_BROWSER="1")
        self.env.pop("BLINKVAANI_POSTGRES_URL", None)
        self.marker = self.directory / "service.json"
        self.command = [sys.executable, "-m", "blinkvaani"]
        self.enterContext(patch.object(storage, "DATA", self.directory))

    def cli(self, *args):
        return subprocess.run(self.command + list(args), check=False, env=self.env, capture_output=True, text=True, timeout=30)

    def test_empty_data_setting_uses_the_project_runtime(self):
        result = subprocess.check_output(
            [sys.executable, "-c", "from blinkvaani.storage import DATA; print(DATA)"],
            env={**self.env, "BLINKVAANI_DATA": ""},
            text=True,
        )
        self.assertEqual(Path(result.strip()), storage.ROOT / "runtime")

    def test_two_launches_reuse_one_instance_and_stop_waits(self):
        args = ["serve", "--port", "0", "--local-mail", "--open-browser"]
        server = subprocess.Popen(self.command + args, env=self.env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            deadline = time.monotonic() + 25
            while not self.marker.exists() and time.monotonic() < deadline:
                self.assertIsNone(server.poll(), "The first launch exited before creating a marker")
                time.sleep(0.1)
            started = json.loads(self.marker.read_text())
            another = self.cli(*args)
            self.assertEqual(another.returncode, 0, another.stderr)
            self.assertIn(f"http://127.0.0.1:{started['port']}", another.stdout)
            self.assertEqual(json.loads(self.marker.read_text()), started)
            stopped = self.cli("stop")
            self.assertEqual(stopped.returncode, 0, stopped.stderr)
            self.assertFalse(self.marker.exists())
            with self.assertRaises(OSError), socket.create_connection(("127.0.0.1", started["port"]), timeout=1):
                pass
            self.assertEqual(server.wait(timeout=8), 0)
        finally:
            if server.poll() is None:
                server.terminate()
                server.wait(timeout=10)

    def test_stale_marker_never_controls_unrelated_listener(self):
        class OtherApp(BaseHTTPRequestHandler):
            def do_GET(self):
                self.send_response(200)
                self.end_headers()
                self.wfile.write(b"other application")

            def log_message(self, *args):
                pass

        with ThreadingHTTPServer(("127.0.0.1", 0), OtherApp) as listener:
            thread = Thread(target=listener.serve_forever, daemon=True)
            thread.start()
            try:
                port = listener.server_address[1]
                token = "a" * 32
                self.marker.write_text(json.dumps({"token": token, "port": port, "pid": os.getpid()}))
                self.assertIsNone(service._active_instance())
                self.assertEqual(self.cli("stop").returncode, 0)
                self.assertFalse((self.directory / ("stop-" + token)).exists())
                denied = self.cli("serve", "--port", str(port), "--open-browser")
                self.assertNotEqual(denied.returncode, 0)
                self.assertNotIn(f"Open http://127.0.0.1:{port}", denied.stdout)
                with socket.create_connection(("127.0.0.1", port), timeout=1):
                    pass
            finally:
                listener.shutdown()
                thread.join(timeout=3)

    def test_browser_preference_and_headless_override(self):
        with patch("blinkvaani.service.webbrowser.open") as launch, patch.dict(os.environ, BLINKVAANI_NO_BROWSER="0"):
            service._announce(8765, False)
            launch.assert_not_called()
            service._announce(8765, True)
            launch.assert_called_once_with("http://127.0.0.1:8765", new=2)
            os.environ["BLINKVAANI_NO_BROWSER"] = "1"
            service._announce(8765, True)
            self.assertEqual(launch.call_count, 1)
