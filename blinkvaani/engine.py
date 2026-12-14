"""Timestamp-based eye events and a deterministic Morse decoder."""

from dataclasses import dataclass
from math import dist, isfinite
from statistics import mean, pstdev

import numpy as np

CODES = dict(
    zip(
        "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
        [".-", "-...", "-.-.", "-..", ".", "..-.", "--.", "....", "..", ".---", "-.-", ".-..", "--", "-.", "---", ".--.", "--.-", ".-.", "...", "-", "..-", "...-", ".--", "-..-", "-.--", "--..", "-----", ".----", "..---", "...--", "....-", ".....", "-....", "--...", "---..", "----."],
    )
)
CODES.update(
    {
        ".": ".-.-.-",
        ",": "--..--",
        "?": "..--..",
        "'": ".----.",
        "/": "-..-.",
        "(": "-.--.",
        ")": "-.--.-",
        ":": "---...",
        "=": "-...-",
        "+": ".-.-.",
        "-": "-....-",
        '"': ".-..-.",
        "@": ".--.-.",
    }
)
LETTERS = {v: k for k, v in CODES.items()}
FEATURES = ["duration", "min_ratio", "mean_ratio"]
EXTENDED_FEATURES = [
    "max_ratio",
    "std_ratio",
    "left_ratio",
    "right_ratio",
    "symmetry",
    "closure_speed",
    "reopening_speed",
    "samples",
]


@dataclass
class Calibration:
    closed: float = 0.21
    short: float = 0.22
    long: float = 0.65
    command: float = 1.65
    gap: float = 1.05
    word: float = 3.0

    @classmethod
    def parse(cls, values):
        c = cls(**{k: float(v) for k, v in values.items() if k in cls.__annotations__})
        if not (
            0.03 <= c.closed <= 0.55
            and 0.06 <= c.short < c.long < c.command <= 5
            and 0.3 <= c.gap < c.word <= 15
        ):
            raise ValueError(
                "Check the eye threshold, blink durations and pause lengths."
            )
        return c


class EyeEvents:
    def __init__(self, calibration=None, model=None):
        self.c = calibration or Calibration()
        self.model = model
        self.last = None
        self.armed = False
        self.start = None
        self.ratios = []
        self.pairs = []
        self.previous_eye = None
        self.closure_speed = 0

    def reset(self):
        self.armed = False
        self.start = None
        self.ratios.clear()
        self.pairs.clear()
        self.previous_eye = None

    def update(self, eye, now, pair=None):
        if (
            eye is None
            or not isfinite(eye)
            or (self.last is not None and now - self.last > 0.45)
        ):
            self.reset()
        elapsed = now - self.last if self.last is not None else 0
        self.last = now
        if eye is None or not isfinite(eye):
            return None
        previous = self.previous_eye
        self.previous_eye = eye
        # Separate closing and reopening thresholds suppress jitter at the boundary.
        threshold = self.c.closed * (1.06 if self.start is not None else 1)
        if eye < threshold:
            if self.armed:
                if self.start is None:
                    self.start = now
                    self.closure_speed = (
                        max(0, (previous - eye) / elapsed)
                        if previous is not None and elapsed > 0
                        else 0
                    )
                if now - self.start > 6:
                    # Keep the start time to report one rejected closure on reopening.
                    return None
                self.ratios.append(eye)
                self.pairs.append(pair if pair is not None else (eye, eye))
            return None
        self.armed = True
        if self.start is None:
            return None
        duration = now - self.start
        features = dict(zip(FEATURES, [duration, min(self.ratios), mean(self.ratios)]))
        features.update(
            max_ratio=max(self.ratios),
            std_ratio=pstdev(self.ratios),
            left_ratio=mean(p[0] for p in self.pairs),
            right_ratio=mean(p[1] for p in self.pairs),
            symmetry=mean(abs(l - r) for l, r in self.pairs),
            samples=len(self.ratios),
            closure_speed=self.closure_speed,
            reopening_speed=max(0, (eye - self.ratios[-1]) / elapsed)
            if elapsed > 0
            else 0,
        )
        self.start = None
        self.ratios.clear()
        self.pairs.clear()
        label = (
            "uncertain"
            if duration > 6
            else "command"
            if duration >= self.c.command
            else "long"
            if duration >= self.c.long
            else "short"
            if duration >= self.c.short
            else "natural"
        )
        if self.model and label in ("short", "long", "natural"):
            keys = getattr(self.model, "blink_features_", FEATURES)
            probs = self.model.predict_proba([[features[key] for key in keys]])[0]
            index = probs.argmax()
            label = (
                str(self.model.classes_[index]) if probs[index] >= 0.7 else "uncertain"
            )
        return {"kind": label, **features}


def eye_ratio(points):
    width = dist(points[0], points[3])
    return (
        (dist(points[1], points[5]) + dist(points[2], points[4])) / (2 * width)
        if width
        else 0
    )


def tracking_measurement(gray, detector, predictor):
    gray = np.ascontiguousarray(gray)
    faces = detector(gray, 0)
    if not faces:
        return None, "No face detected"
    if len(faces) > 1:
        return None, "More than one face in view"
    face = faces[0]
    height, width = gray.shape
    if (
        face.left() < 0
        or face.top() < 0
        or face.right() >= width
        or face.bottom() >= height
    ):
        return None, "Center your face in the frame"
    patch = gray[face.top() : face.bottom() + 1, face.left() : face.right() + 1]
    if patch.mean() < 32 or patch.mean() > 235 or patch.std() < 8:
        return None, "Adjust lighting on your face"
    shape = predictor(gray, face)
    if any(
        not (0 <= shape.part(i).x < width and 0 <= shape.part(i).y < height)
        for i in range(36, 48)
    ):
        return None, "Eye landmarks out of frame"
    ratios = [
        eye_ratio([(shape.part(i).x, shape.part(i).y) for i in range(start, start + 6)])
        for start in (36, 42)
    ]
    if min(ratios) <= 0 or max(ratios) > 0.75 or abs(ratios[0] - ratios[1]) > 0.21:
        return None, "Unreliable eye landmarks; face the camera"
    return (ratios[1], ratios[0]), ""


def eye_measurement(gray, detector, predictor):
    pair, _ = tracking_measurement(gray, detector, predictor)
    return mean(pair) if pair else None
