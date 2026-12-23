"""Administrator research workflows for authorized feature CSVs and persisted models."""

import base64
import csv
import hashlib
import json
import os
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
MAX_CLOUD_MODEL_BYTES = 1_500_000
DatasetId = Annotated[str, Field(pattern=r"^[0-9a-f]{64}$")]
VersionId = Annotated[str, Field(pattern="^" + VERSION + "$")]
training_lock = threading.Lock()
activation_lock = threading.Lock()


def administrator(req: Request):
    from .api import user

    with storage.db() as con:
        return user(req, con, "admin")["id"]


router = APIRouter(
    prefix="/api/admin/ml",
    tags=["Administrator research"],
    dependencies=[Depends(administrator)],
)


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


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf8"))


def db_has_ml_tables(con) -> bool:
    if os.getenv("BLINKVAANI_POSTGRES_URL"):
        return bool(
            con.execute("SELECT to_regclass('ml_datasets')").fetchone()[0]
            and con.execute("SELECT to_regclass('ml_models')").fetchone()[0]
        )
    return (
        con.execute(
            "SELECT count(*) FROM sqlite_master WHERE type='table' AND name IN ('ml_datasets','ml_models')"
        ).fetchone()[0]
        == 2
    )


def hydrate_dataset(key: str) -> Path | None:
    folder = storage.DATA / "datasets" / key
    csv_path = folder / "features.csv"
    if csv_path.is_file():
        return csv_path
    with storage.db() as con:
        if not db_has_ml_tables(con):
            return None
        row = con.execute(
            "SELECT csv_text,metadata_json FROM ml_datasets WHERE id=?", (key,)
        ).fetchone()
    if not row:
        return None
    folder.mkdir(parents=True, exist_ok=True)
    csv_path.write_text(row["csv_text"], encoding="utf8")
    (folder / "metadata.json").write_text(row["metadata_json"], encoding="utf8")
    return csv_path


def hydrate_model(version: str) -> None:
    folder = storage.DATA / "models" / version
    metrics_path = folder / "metrics.json"
    artifact_path = folder / "classifier.joblib"
    if metrics_path.is_file() and artifact_path.is_file():
        return
    with storage.db() as con:
        if not db_has_ml_tables(con):
            return
        row = con.execute(
            "SELECT metadata_json,artifact_b64,artifact_sha256 FROM ml_models WHERE version=?",
            (version,),
        ).fetchone()
    if not row:
        return
    folder.mkdir(parents=True, exist_ok=True)
    if not metrics_path.is_file():
        metrics_path.write_text(row["metadata_json"], encoding="utf8")
    if row["artifact_b64"] and not artifact_path.is_file():
        raw = base64.b64decode(row["artifact_b64"].encode("ascii"))
        if row["artifact_sha256"] and hashlib.sha256(raw).hexdigest() != row["artifact_sha256"]:
            return
        artifact_path.write_bytes(raw)


def active_version():
    pointer = storage.DATA / "metrics.json"
    if pointer.is_file():
        return read_json(pointer).get("version")
    with storage.db() as con:
        if not db_has_ml_tables(con):
            return None
        row = con.execute(
            "SELECT version,metadata_json FROM ml_models WHERE is_active=1 LIMIT 1"
        ).fetchone()
    if not row:
        return None
    hydrate_model(row["version"])
    storage.DATA.mkdir(parents=True, exist_ok=True)
    pointer.write_text(row["metadata_json"], encoding="utf8")
    return row["version"]


def list_versions():
    by_version = {}
    for path in sorted((storage.DATA / "models").glob("*/metrics.json"), reverse=True):
        if not re.fullmatch(VERSION, path.parent.name):
            continue
        report = read_json(path)
        by_version[path.parent.name] = {
            "version": path.parent.name,
            "selected": report.get("selected"),
            "events": report.get("events"),
            "participants": report.get("participants"),
            "evaluated": bool(report.get("held_out", {}).get(report.get("selected"))),
        }
    with storage.db() as con:
        if db_has_ml_tables(con):
            for row in con.execute(
                "SELECT version,metadata_json FROM ml_models ORDER BY created_at DESC"
            ):
                if row["version"] in by_version or not re.fullmatch(VERSION, row["version"]):
                    continue
                report = json.loads(row["metadata_json"])
                by_version[row["version"]] = {
                    "version": row["version"],
                    "selected": report.get("selected"),
                    "events": report.get("events"),
                    "participants": report.get("participants"),
                    "evaluated": bool(report.get("held_out", {}).get(report.get("selected"))),
                }
    return [by_version[k] for k in sorted(by_version, reverse=True)]


@router.get("")
def overview():
    from .train import candidates

    by_id = {}
    for p in (storage.DATA / "datasets").glob("*/metadata.json"):
        if re.fullmatch(r"[0-9a-f]{64}", p.parent.name):
            meta = read_json(p)
            by_id[meta["id"]] = meta
    with storage.db() as con:
        if db_has_ml_tables(con):
            for row in con.execute("SELECT id,metadata_json FROM ml_datasets"):
                if row["id"] not in by_id:
                    by_id[row["id"]] = json.loads(row["metadata_json"])
    return {
        "datasets": sorted(by_id.values(), key=lambda d: d["imported"], reverse=True),
        "versions": list_versions(),
        "active": active_version(),
        "algorithms": list(candidates()),
        "training": training_lock.locked(),
    }


@router.get("/versions/{version}")
def version_details(version: VersionId):
    hydrate_model(version)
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
    with storage.db() as con:
        if db_has_ml_tables(con) and con.execute(
            "SELECT 1 FROM ml_datasets WHERE id=?", (identifier,)
        ).fetchone():
            raise HTTPException(409, "This CSV is already in the dataset library.")
    with tempfile.TemporaryDirectory(dir=library, prefix=".import-") as tmp:
        staging = Path(tmp) / "result"
        staging.mkdir()
        path = staging / "features.csv"
        path.write_bytes(content)
        try:
            dataset = read_dataset([path], require_trainable=False, strict_columns=True)
        except (ValueError, csv.Error) as exc:
            message = str(exc)
            if "could not convert string" in message:
                message = (
                    message.split("could not convert string")[0]
                    + "expected a numeric feature"
                )
            raise HTTPException(422, message[:250]) from exc
        metadata = {
            "id": identifier,
            "name": name,
            "events": len(dataset.y),
            "participants": len(set(dataset.groups)),
            "classes": dict(Counter(dataset.y.tolist())),
            "features": dataset.features,
            "authorized_by": actor,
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
        if db_has_ml_tables(con):
            con.execute(
                "INSERT INTO ml_datasets(id,name,csv_text,metadata_json,imported_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
                (identifier, name, data.content, json.dumps(metadata), metadata["imported"]),
            )
        storage.audit(con, f"Admin {actor} imported authorized ML dataset {identifier[:12]}")
    return metadata


@router.post("/train")
def train_version(data: TrainingConfig, actor: int = Depends(administrator)):
    from .train import train

    if len(set(data.datasets)) != len(data.datasets):
        raise HTTPException(422, "Each dataset can be selected once.")
    files = [hydrate_dataset(key) for key in data.datasets]
    if not all(p is not None and p.is_file() for p in files):
        raise HTTPException(404, "A selected dataset is unavailable.")
    if not training_lock.acquire(blocking=False):
        raise HTTPException(409, "A training run is already in progress.")
    try:
        report = train(
            files,
            storage.DATA,
            algorithm=data.algorithm,
            test_size=data.test_percent / 100,
            estimators=data.estimators,
            activate=False,
            dataset_ids=data.datasets,
        )
    except (ValueError, csv.Error) as exc:
        raise HTTPException(422, str(exc)[:250]) from exc
    finally:
        training_lock.release()
    artifact = storage.DATA / "models" / report["version"] / "classifier.joblib"
    artifact_bytes = artifact.read_bytes() if artifact.is_file() else b""
    artifact_b64 = (
        base64.b64encode(artifact_bytes).decode("ascii")
        if artifact_bytes and len(artifact_bytes) <= MAX_CLOUD_MODEL_BYTES
        else None
    )
    if artifact_b64 is None:
        report["artifact_external"] = True
        metrics_file = storage.DATA / "models" / report["version"] / "metrics.json"
        metrics_file.write_text(json.dumps(report), encoding="utf8")
    with storage.db() as con:
        if db_has_ml_tables(con):
            con.execute(
                "INSERT INTO ml_models(version,metadata_json,artifact_b64,artifact_sha256,is_active,created_at) VALUES(?,?,?,?,0,?)",
                (
                    report["version"],
                    json.dumps(report),
                    artifact_b64,
                    report.get("artifact_sha256"),
                    report["version"],
                ),
            )
        storage.audit(con, f"Admin {actor} completed model evaluation {report['version']}")
    return {"version": report["version"], "selected": report["selected"]}


def verified_model(version):
    import joblib

    hydrate_model(version)
    folder = storage.DATA / "models" / version
    report = version_details(version)
    artifact = folder / "classifier.joblib"
    if (
        report.get("version") != version
        or not artifact.is_file()
        or not report.get("held_out", {}).get(report.get("selected"))
    ):
        raise HTTPException(
            422, "A completed held-out evaluation and classifier are required."
        )
    if report.get("artifact_sha256"):
        with artifact.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != report["artifact_sha256"]:
                raise HTTPException(422, "The classifier differs from its training artifact.")
    # Only locally trained model versions are addressable. Uploaded files are numeric CSVs.
    try:
        classifier = joblib.load(artifact)
        if (
            not callable(getattr(classifier, "predict_proba", None))
            or list(classifier.classes_) != report["labels"]
            or list(classifier.blink_features_) != report["features"]
        ):
            raise ValueError("Feature schema mismatch")
    except (
        OSError,
        ValueError,
        ImportError,
        KeyError,
        IndexError,
        EOFError,
        AttributeError,
    ) as exc:
        raise HTTPException(422, "The local classifier could not be verified.") from exc
    return report


@router.post("/activate")
def activate_version(data: Activation, actor: int = Depends(administrator)):
    from .train import publish_active

    report = (
        verified_model(data.version)
        if data.version
        else {"version": None, "mode": "rules"}
    )
    with activation_lock:
        active = active_version()
        if data.version and active == data.version:
            return {"active": active}
        if active != data.expected_active:
            raise HTTPException(
                409, "The active version has changed. Refresh before switching."
            )
        publish_active(report, storage.DATA)
        with storage.db() as con:
            if db_has_ml_tables(con):
                con.execute("UPDATE ml_models SET is_active=0 WHERE is_active=1")
                if data.version:
                    con.execute(
                        "UPDATE ml_models SET is_active=1 WHERE version=?",
                        (data.version,),
                    )
            storage.audit(
                con,
                f"Admin {actor} activated {data.version or 'calibrated rules'} (previous: {active or 'rules'})",
            )
    return {"active": data.version}
