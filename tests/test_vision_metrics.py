from unittest import TestCase
from unittest.mock import Mock

import numpy as np

from blinkvaani.engine import (
    CODES,
    EXTENDED_FEATURES,
    LETTERS,
    EyeEvents,
    tracking_measurement,
)


class VisionMetricsTests(TestCase):
    def test_extended_features_and_hysteresis(self):
        engine = EyeEvents()
        for value, now in [(0.32, 0), (0.15, 0.1), (0.215, 0.2), (0.14, 0.3)]:
            self.assertIsNone(engine.update(value, now, (value + 0.01, value - 0.01)))
        event = engine.update(0.35, 0.4, (0.34, 0.36))
        self.assertEqual(event["kind"], "short")
        self.assertTrue(all(key in event for key in EXTENDED_FEATURES))
        self.assertEqual(event["samples"], 3)
        self.assertAlmostEqual(event["symmetry"], 0.02)
        self.assertIsNone(engine.update(0.35, 0.5))

    def test_quality_rejections(self):
        frame = np.zeros((100, 100), dtype=np.uint8)
        detector = Mock(return_value=[])
        predictor = Mock()
        self.assertEqual(
            tracking_measurement(frame, detector, predictor)[1], "No face detected"
        )
        face = Mock()
        face.left.return_value = 12
        face.top.return_value = 10
        face.right.return_value = 90
        face.bottom.return_value = 80
        detector.return_value = [face, face]
        self.assertIn(
            "More than one", tracking_measurement(frame, detector, predictor)[1]
        )
        detector.return_value = [face]
        self.assertIn("lighting", tracking_measurement(frame, detector, predictor)[1])
        face.left.return_value = -3
        self.assertIn("Center", tracking_measurement(frame, detector, predictor)[1])
        predictor.assert_not_called()

    def test_punctuation_round_trip(self):
        self.assertEqual(CODES["?"], "..--..")
        self.assertEqual(len(LETTERS), len(CODES))
        for char, seq in CODES.items():
            self.assertEqual(LETTERS[seq], char)
