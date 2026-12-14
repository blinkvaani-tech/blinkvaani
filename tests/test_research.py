"""Synthetic fixtures exercise study plumbing without publishing participant scores."""

import csv
import io
import tempfile
import time
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch

from fastapi import FastAPI
from fastapi.testclient import TestClient
from openpyxl import load_workbook

from blinkvaani import storage
from blinkvaani.research_reports import router
from blinkvaani.train import partitions, read_dataset


class ResearchTests(unittest.TestCase):
    def test_validation_and_participant_separation(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "fixture.csv"
            with path.open("w", newline="") as f:
                w = csv.writer(f)
                w.writerow(
                    ["participant", "label", "duration", "min_ratio", "mean_ratio", "short_threshold", "long_threshold"]
                )
                for subject in range(5):
                    for label, d in [("natural", 0.1), ("short", 0.4), ("long", 0.9)]:
                        w.writerow([f"P{subject}", label, d, 0.08, 0.12, 0.22, 0.7])
            data = read_dataset([path])
            dev, test, folds = partitions(data)
            self.assertTrue(set(data.groups[dev]).isdisjoint(data.groups[test]))
            for tr, val in folds:
                self.assertTrue(set(data.groups[tr]).isdisjoint(data.groups[val]))
                self.assertTrue(set(tr).isdisjoint(test))
                self.assertTrue(set(val).isdisjoint(test))
            with self.assertRaisesRegex(ValueError, "twice"):
                read_dataset([path, path])
            copied = Path(directory) / "copy.csv"
            copied.write_bytes(path.read_bytes())
            with self.assertRaisesRegex(ValueError, "identical copy"):
                read_dataset([path, copied])
            with copied.open("a", newline="") as f:
                f.write("P1,short,.35\n")
            with self.assertRaisesRegex(ValueError, "wrong number"):
                read_dataset([copied])
            with path.open("a") as f:
                f.write("P1,short,nan,.1,.2,.2,.7\n")
            with self.assertRaisesRegex(ValueError, "line"):
                read_dataset([path])

    def test_archive_and_export(self):
        app = FastAPI()
        app.include_router(router)
        with (
            tempfile.TemporaryDirectory() as d,
            patch.object(storage, "DATA", Path(d)),
            TestClient(app) as c,
        ):
            storage.init()
            with storage.db() as con:
                for name in ["user1", "user2"]:
                    row = con.execute(
                        "INSERT INTO accounts(email,name,role,password,verified) VALUES(?,?,'user','unused',1)",
                        (name + "@example.test", name),
                    )
                    con.execute(
                        "INSERT INTO sessions VALUES(?,?,?)",
                        (storage.digest(name), row.lastrowid, time.time() + 60),
                    )
            trial = {
                "participant": "P01",
                "session_id": str(uuid.uuid4()),
                "consent_at": "2026-01-01T00:00:00Z",
                "started_at": "2026-01-01T00:00:00Z",
                "calibration_id": "Default",
                "type": "Phrase",
                "classifier": "calibrated rules",
                "target": "HI",
                "output": "=HI",
                "lighting": "Daylight",
                "glasses": "Unrecorded",
                "distance": "Unrecorded",
                "head_angle": "Frontal",
                "seconds": 12,
                "tracked_seconds": 11,
                "tracking_losses": 1,
                "interruptions": "4",
                "rejected_events": 0,
                "command_events": 0,
                "detected_symbols": 1,
                "natural_events": 0,
                "short_events": 1,
                "long_events": 0,
                "missed_events": 0,
                "edit_distance": 1,
                "character_error_percent": 50,
                "word_error_percent": 100,
                "words_per_minute": 5,
                "output_characters_per_minute": 15,
                "idle_symbols_per_tracked_minute": "",
                "tracking_available_percent": 91.667,
                "mean_commit_latency_ms": 1050,
            }
            data = {"trials": [trial]}
            self.assertEqual(c.post("/api/research/save", json=data).status_code, 401)
            r = c.post("/api/research/workbook", json=data)
            self.assertEqual(
                r.status_code, 200, r.text[:80] if r.status_code != 200 else ""
            )
            book = load_workbook(io.BytesIO(r.content))
            idx = [cell.value for cell in book.active[1]].index("output")
            self.assertEqual(book.active[2][idx].data_type, "s")
            self.assertEqual(
                c.post(
                    "/api/research/workbook",
                    json={"trials": [dict(trial, participant="=formula")]},
                ).status_code,
                422,
            )
            c.cookies.set("blink_session", "user1")
            for _ in range(2):
                self.assertEqual(
                    c.post("/api/research/save", json=data).status_code, 200
                )
            self.assertEqual(len(c.get("/api/research/saved").json()["trials"]), 1)
            c.cookies.set("blink_session", "user2")
            c.post("/api/research/delete/" + trial["session_id"])
            self.assertEqual(c.get("/api/research/saved").json()["trials"], [])
            c.cookies.set("blink_session", "user1")
            self.assertEqual(len(c.get("/api/research/saved").json()["trials"]), 1)
            c.post("/api/research/delete/" + trial["session_id"])
            self.assertEqual(c.get("/api/research/saved").json()["trials"], [])


if __name__ == "__main__":
    unittest.main()
