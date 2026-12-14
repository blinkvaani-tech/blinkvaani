"""Administrator research workflows for authorized local feature CSVs and models."""

import csv
import hashlib
import json
import re
import tempfile
import threading
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field

from . import storage

VERSION = r"[0-9]{8}T[0-9]{6}Z-[0-9a-f]{8}"
DatasetId = Annotated[str, Field(pattern=r"^[0-9a-f]{64}$")]
VersionId = Annotated[str, Field(pattern="^" + VERSION + "$")]
training_lock = threading.Lock()
activation_lock = threading.Lock()


def administrator(req: Request):
    from .api import user

    with storage.db() as con:
        return user(req, con, "admin")["id"]


router = APIRouter(prefix="/api/admin/ml", tags=["Administrator research"],
                   dependencies=[Depends(administrator)])


class DatasetUpload(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=100)
    content: str = Field(min_length=1, max_length=2_000_000)
    authorized: Literal[True]


class TrainingConfig(BaseModel):
    model_config = ConfigDict(extra="forbid")
    datasets: list[DatasetId] = Field(min_length=1, max_length=20)
    algorithm: str | None = Field(default=None, max_length=40)
    test_percent: Literal[10, 20, 30] = 20
    estimators: int = Field(default=100, ge=1, le=500)


class Activation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    version: VersionId | None
    expected_active: str | None = Field(max_length=100)


def read_json(path):
    return json.loads(path.read_text(encoding="utf8"))


def active_version():
    pointer = storage.DATA / "metrics.json"
    return read_json(pointer).get("version") if pointer.is_file() else None


def list_versions():
    versions = []
    for path in sorted((storage.DATA / "models").glob("*/metrics.json"), reverse=True):
        if not re.fullmatch(VERSION, path.parent.name):
            continue
        report = read_json(path)
        versions.append({
            "version": path.parent.name, "selected": report.get("selected"),
            "events": report.get("events"), "participants": report.get("participants"),
            "evaluated": bool(report.get("held_out", {}).get(report.get("selected"))),
        })
    return versions


@router.get("")
def overview():
    from .train import candidates

    datasets = [
        read_json(p) for p in (storage.DATA / "datasets").glob("*/metadata.json")
        if re.fullmatch(r"[0-9a-f]{64}", p.parent.name)
    ]
    return {
        "datasets": sorted(datasets, key=lambda d: d["imported"], reverse=True),
        "versions": list_versions(),
        "active": active_version(), "algorithms": list(candidates()),
        "training": training_lock.locked(),
    }


@router.get("/versions/{version}")
def version_details(version: VersionId):
    path = storage.DATA / "models" / version / "metrics.json"
    if not path.is_file():
        raise HTTPException(404, "Model version unavailable.")
    return read_json(path)


@router.post("/datasets")
def import_dataset(data: DatasetUpload, actor: int = Depends(administrator)):
    from .train import read_dataset

    name = data.name.strip()
    if not name or any(ord(c) < 32 for c in name):
        raise HTTPException(422, "Enter a descriptive dataset name.")
    content = data.content.encode("utf8")
    if len(content) > 2_000_000:
        raise HTTPException(413, "Choose a CSV under 2 MB.")
    identifier = hashlib.sha256(content).hexdigest()
    library = storage.DATA / "datasets"
    library.mkdir(parents=True, exist_ok=True)
    folder = library / identifier
    if folder.is_dir():
        raise HTTPException(409, "This CSV is already in the dataset library.")
    with tempfile.TemporaryDirectory(dir=library, prefix=".import-") as tmp:
        staging = Path(tmp) / "result"
        staging.mkdir()
        path = staging / "features.csv"
        path.write_bytes(content)
        try:
            dataset = read_dataset([path], require_trainable=False, strict_columns=True)
        except (ValueError, csv.Error) as exc:
            # CSV validation errors can contain raw submitted data, so return the
            # violated field/line without echoing any offending cell content.
            message = str(exc)
            if "could not convert string" in message:
                message = message.split("could not convert string")[0] + "expected a numeric feature"
            raise HTTPException(422, message[:250]) from exc
        metadata = {
            "id": identifier, "name": name, "events": len(dataset.y),
            "participants": len(set(dataset.groups)), "classes": dict(Counter(dataset.y.tolist())),
            "features": dataset.features, "authorized_by": actor,
            "imported": datetime.now(UTC).isoformat(),
        }
        (staging / "metadata.json").write_text(json.dumps(metadata), encoding="utf8")
        try:
            staging.rename(folder)
        except OSError:
            if folder.is_dir():
                raise HTTPException(409, "This CSV is already in the dataset library.")
            raise
    with storage.db() as con:
        storage.audit(con, f"Admin {actor} imported authorized ML dataset {identifier[:12]}")
    return metadata


@router.post("/train")
def train_version(data: TrainingConfig, actor: int = Depends(administrator)):
    from .train import train

    if len(set(data.datasets)) != len(data.datasets):
        raise HTTPException(422, "Each dataset can be selected once.")
    files = [storage.DATA / "datasets" / key / "features.csv" for key in data.datasets]
    if not all(p.is_file() for p in files):
        raise HTTPException(404, "A selected dataset is unavailable.")
    if not training_lock.acquire(blocking=False):
        raise HTTPException(409, "A training run is already in progress.")
    try:
        report = train(files, storage.DATA, algorithm=data.algorithm,
                       test_size=data.test_percent / 100, estimators=data.estimators,
                       activate=False, dataset_ids=data.datasets)
    except (ValueError, csv.Error) as exc:
        raise HTTPException(422, str(exc)[:250]) from exc
    finally:
        training_lock.release()
    with storage.db() as con:
        storage.audit(con, f"Admin {actor} completed model evaluation {report['version']}")
    return {"version": report["version"], "selected": report["selected"]}


def verified_model(version):
    import joblib

    folder = storage.DATA / "models" / version
    report = version_details(version)
    artifact = folder / "classifier.joblib"
    if (report.get("version") != version or not artifact.is_file()
        or not report.get("held_out", {}).get(report.get("selected"))):
        raise HTTPException(422, "A completed held-out evaluation and classifier are required.")
    if report.get("artifact_sha256"):
        with artifact.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != report["artifact_sha256"]:
                raise HTTPException(422, "The classifier differs from its training artifact.")
    # Only locally trained model versions are addressable. Uploaded files are numeric CSVs.
    try:
        classifier = joblib.load(artifact)
        if (not callable(getattr(classifier, "predict_proba", None))
            or list(classifier.classes_) != report["labels"]
            or list(classifier.blink_features_) != report["features"]):
            raise ValueError("Feature schema mismatch")
    except (OSError, ValueError, ImportError, KeyError, IndexError, EOFError, AttributeError) as exc:
        raise HTTPException(422, "The local classifier could not be verified.") from exc
    return report


@router.post("/activate")
def activate_version(data: Activation, actor: int = Depends(administrator)):
    from .train import publish_active

    report = verified_model(data.version) if data.version else {"version": None, "mode": "rules"}
    with activation_lock:
        active = active_version()
        if data.version and active == data.version:
            return {"active": active}
        if active != data.expected_active:
            raise HTTPException(409, "The active version has changed. Refresh before switching.")
        publish_active(report, storage.DATA)
        with storage.db() as con:
            storage.audit(con, f"Admin {actor} activated {data.version or 'calibrated rules'} (previous: {active or 'rules'})")
    return {"active": data.version}


