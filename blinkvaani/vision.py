import asyncio
import base64
import json
import os
import threading
import time
from collections import deque
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import WebSocket, WebSocketDisconnect

from . import storage
from .engine import Calibration, EyeEvents, tracking_measurement

camera_lock = threading.Lock()


@lru_cache(maxsize=1)
def landmarks():
    import dlib

    path = Path(
        os.environ.get(
            "BLINKVAANI_LANDMARK_MODEL",
            storage.ROOT / "shape_predictor_68_face_landmarks.dat",
        )
    )
    if not path.is_file():
        raise RuntimeError(
            "Landmark predictor missing. Set BLINKVAANI_LANDMARK_MODEL to your existing 68-point predictor file."
        )
    return dlib.get_frontal_face_detector(), dlib.shape_predictor(str(path))


class Camera:
    def __init__(self, index, calibration, use_model, resolution=640):
        import cv2

        self.cv = cv2
        self.detector, self.predictor = landmarks()
        self.eye = EyeEvents(calibration)
        self.classifier = "calibrated rules"
        self.frame_times = deque(maxlen=32)
        self.blinks = deque()
        self.blink_count = 0
        self.started = time.monotonic()
        self.warning = ""
        version = None
        path = storage.DATA / "classifier.joblib"
        manifest = storage.DATA / "metrics.json"
        if use_model:
            try:
                if not manifest.exists():
                    from .admin_ml import active_version

                    active_version()
                deployment = json.loads(manifest.read_text(encoding="utf8")) if manifest.exists() else {}
                if deployment.get("mode") != "rules":
                    import joblib

                    version = deployment.get("version")
                    if version:
                        from .admin_ml import hydrate_model

                        hydrate_model(version)
                        path = storage.DATA / "models" / version / "classifier.joblib"
                    model = joblib.load(path)
                    if not hasattr(model, "predict_proba"):
                        raise ValueError("Unsupported classifier")
                    self.eye.model = model
                    self.classifier = version or "legacy trained model"
            except (
                ImportError,
                OSError,
                ValueError,
                EOFError,
                AttributeError,
                KeyError,
            ):
                self.warning = (
                    "Trained classifier unavailable. Using calibrated timing rules."
                )
        self.cap = cv2.VideoCapture(index)
        self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, resolution)
        self.cap.set(
            cv2.CAP_PROP_FRAME_HEIGHT,
            720 if resolution == 1280 else resolution * 3 // 4,
        )
        if not self.cap.isOpened():
            self.cap.release()
            raise RuntimeError(
                "Camera unavailable. Check permissions, device index, or close other camera apps."
            )

    def frame(self):
        ok, image = self.cap.read()
        now = time.monotonic()
        if not ok:
            raise RuntimeError("The camera stopped delivering frames.")
        cv = self.cv
        image = cv.resize(image, (480, round(480 * image.shape[0] / image.shape[1])))
        pair, quality = tracking_measurement(
            cv.cvtColor(image, cv.COLOR_BGR2GRAY), self.detector, self.predictor
        )
        ratio = sum(pair) / 2 if pair else None
        event = self.eye.update(ratio, now, pair)
        self.frame_times.append(now)
        if event and event["kind"] in ("short", "long", "natural"):
            self.blink_count += 1
            self.blinks.append(now)
        while self.blinks and self.blinks[0] < now - 60:
            self.blinks.popleft()
        interval = self.frame_times[-1] - self.frame_times[0]
        ok, encoded = cv.imencode(
            ".jpg", cv.flip(image, 1), [cv.IMWRITE_JPEG_QUALITY, 55]
        )
        return {
            "classifier": self.classifier,
            "warning": self.warning,
            "quality": quality,
            "left": pair[0] if pair else None,
            "right": pair[1] if pair else None,
            "fps": round((len(self.frame_times) - 1) / interval, 1)
            if interval
            else None,
            "blink_count": self.blink_count,
            "blink_rate": round(len(self.blinks) * 60 / min(60, now - self.started), 1)
            if now - self.started >= 1
            else None,
            "eye": ratio,
            "closed": ratio is not None
            and (ratio < self.eye.c.closed or self.eye.start is not None),
            "hold_seconds": round(max(0.0, now - self.eye.start), 3)
            if self.eye.start is not None
            else 0.0,
            "event": event,
            "preview": base64.b64encode(encoded).decode() if ok else "",
        }


async def camera_route(ws: WebSocket):
    origin = urlsplit(ws.headers.get("origin", ""))
    if (
        not ws.client
        or ws.client.host not in ("127.0.0.1", "::1")
        or origin.hostname not in ("127.0.0.1", "localhost", "::1")
        or origin.netloc != ws.headers.get("host")
        or origin.scheme not in ("http", "https")
    ):
        await ws.close(code=1008)
        return
    await ws.accept()
    if not camera_lock.acquire(blocking=False):
        await ws.send_json({"error": "Camera in use. Close the other session."})
        await ws.close()
        return
    camera = None
    try:
        cfg = await asyncio.wait_for(ws.receive_json(), 10)
        index = int(cfg.get("index", 0))
        resolution = int(cfg.get("resolution", 640))
        if resolution not in (320, 640, 1280):
            raise ValueError("Choose 320, 640 or 1280 camera width.")
        if not 0 <= index <= 8:
            raise ValueError("Choose camera index 0 to 8.")
        camera = await asyncio.to_thread(
            Camera,
            index,
            Calibration.parse(cfg.get("calibration", {})),
            cfg.get("model") is True,
            resolution,
        )
        while True:
            await ws.send_json(await asyncio.to_thread(camera.frame))
            await asyncio.sleep(0.015)
    except WebSocketDisconnect:
        pass
    except (RuntimeError, ValueError, OSError, TimeoutError, ImportError) as exc:
        try:
            await ws.send_json({"error": str(exc)})
            await ws.close()
        except (RuntimeError, WebSocketDisconnect):
            pass
    finally:
        if camera:
            camera.cap.release()
        camera_lock.release()
