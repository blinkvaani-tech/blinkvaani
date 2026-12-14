"""Validate labelled closure CSVs, compare grouped models and publish a version."""

import argparse
import csv
import hashlib
import importlib
import json
import re
import tempfile
import uuid
from collections import Counter
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from time import perf_counter_ns

import joblib
import numpy as np
from sklearn.base import clone
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
)
from sklearn.model_selection import GroupKFold, GroupShuffleSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC
from sklearn.tree import DecisionTreeClassifier
from sklearn.utils.class_weight import compute_sample_weight

from . import storage
from .engine import EXTENDED_FEATURES as EXTRA
from .engine import FEATURES

BASE_LABELS = ["natural", "short", "long"]


@dataclass
class Dataset:
    x: np.ndarray
    y: np.ndarray
    groups: np.ndarray
    thresholds: np.ndarray
    features: list
    labels: list


def read_dataset(files, *, require_trainable=True, strict_columns=False):
    records = []
    seen = set()
    seen_digests = set()
    for filename in files:
        path = Path(filename).resolve()
        if path in seen:
            raise ValueError("The same input file was supplied twice.")
        seen.add(path)
        with path.open("rb") as raw:
            content_hash = hashlib.file_digest(raw, "sha256").digest()
        if content_hash in seen_digests:
            raise ValueError(f"{path.name}: identical copy of another input file")
        seen_digests.add(content_hash)
        with path.open(encoding="utf-8-sig", newline="") as src:
            reader = csv.DictReader(src)
            if len(set(reader.fieldnames or ())) != len(reader.fieldnames or ()):
                raise ValueError(f"{path.name}: duplicate column header")
            required = {
                "participant",
                "label",
                "short_threshold",
                "long_threshold",
                *FEATURES,
            }
            if not required.issubset(reader.fieldnames or []):
                raise ValueError(
                    f"{path.name}: missing columns {sorted(required - set(reader.fieldnames or []))}"
                )
            if strict_columns and set(reader.fieldnames) - required - set(EXTRA):
                raise ValueError("Import only participant codes, labels, thresholds and supported numeric blink features.")
            for line, row in enumerate(reader, 2):
                if None in row or None in row.values():
                    raise ValueError(
                        f"{path.name}, line {line}: wrong number of CSV columns"
                    )
                records.append((f"{path.name}, line {line}", row))
    if not records:
        raise ValueError("No labelled events found.")
    features = [
        *FEATURES,
        *[f for f in EXTRA if all(row.get(f, "").strip() for _, row in records)],
    ]
    x = []
    y = []
    groups = []
    thresholds = []
    for location, r in records:
        try:
            group = r["participant"].strip()
            label = r["label"].strip().lower()
            values = [float(r[k]) for k in features]
            cut = [float(r[k]) for k in ("short_threshold", "long_threshold")]
            if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,39}", group):
                raise ValueError("invalid participant code")
            if label not in [*BASE_LABELS, "uncertain"]:
                raise ValueError("invalid event label")
            if (
                not np.isfinite(values + cut).all()
                or values[0] <= 0
                or min(values[1:3]) < 0
                or values[1] > values[2]
                or not 0 < cut[0] < cut[1]
            ):
                raise ValueError("inconsistent duration, EAR or thresholds")
            for feature in EXTRA:
                if not r.get(feature, "").strip():
                    continue
                val = float(r[feature])
                if not np.isfinite(val) or val < 0:
                    raise ValueError(f"invalid {feature}")
                if feature == "max_ratio" and val < values[2]:
                    raise ValueError("maximum EAR below mean")
                if feature == "samples" and (not val.is_integer() or val < 1):
                    raise ValueError("sample count must be a positive integer")
        except (ValueError, TypeError, AttributeError) as exc:
            raise ValueError(f"{location}: {exc}") from exc
        x.append(values)
        y.append(label)
        groups.append(group.casefold())
        thresholds.append(cut)
    labels = [k for k in [*BASE_LABELS, "uncertain"] if k in y]
    if require_trainable and (not set(BASE_LABELS) <= set(labels) or len(set(groups)) < 3):
        raise ValueError(
            "Need all three blink classes and at least three distinct participants."
        )
    return Dataset(
        np.array(x),
        np.array(y),
        np.array(groups),
        np.array(thresholds),
        features,
        labels,
    )


def partitions(data, test_size=0.2):
    """Hold out whole participants, then tune exclusively inside the development set."""
    for dev, test in GroupShuffleSplit(
        n_splits=64, test_size=test_size, random_state=42
    ).split(data.x, groups=data.groups):
        count = len(set(data.groups[dev]))
        if count < 2 or set(data.y[test]) != set(data.labels):
            continue
        splits = [
            (dev[a], dev[b])
            for a, b in GroupKFold(min(5, count)).split(dev, groups=data.groups[dev])
        ]
        if all(set(data.y[a]) == set(data.labels) for a, b in splits):
            return dev, test, splits
    raise ValueError(
        "More participants with all event classes are required for independent training, validation and test groups."
    )


@dataclass
class BlinkClassifier:
    estimator: object
    classes_: np.ndarray
    blink_features_: list

    def predict_proba(self, x):
        return self.estimator.predict_proba(x)


def candidates():
    models = {
        "Logistic Regression": (
            make_pipeline(
                StandardScaler(), LogisticRegression(max_iter=1500, random_state=42)
            ),
            "logisticregression__C",
            [0.5, 2.0],
        ),
        "SVM": (
            make_pipeline(StandardScaler(), SVC(probability=True, random_state=42)),
            "svc__C",
            [1, 4],
        ),
        "Decision Tree": (DecisionTreeClassifier(random_state=42), "max_depth", [3, 6]),
        "Random Forest": (
            RandomForestClassifier(n_estimators=64, random_state=42, n_jobs=1),
            "max_depth",
            [4, None],
        ),
        "Gradient Boosting": (
            GradientBoostingClassifier(n_estimators=40, random_state=42),
            "max_depth",
            [1, 2],
        ),
    }
    try:
        from xgboost import XGBClassifier
    except (ImportError, OSError):
        pass
    else:
        models["XGBoost"] = (
            XGBClassifier(n_estimators=40, n_jobs=1, random_state=42, verbosity=0),
            "max_depth",
            [2, 4],
        )
    return models


def fit_model(estimator, data, index):
    labels = np.asarray(data.labels)
    y = np.array([data.labels.index(k) for k in data.y[index]])
    weight = compute_sample_weight("balanced", y)
    key = (
        estimator.steps[-1][0] + "__" if hasattr(estimator, "steps") else ""
    ) + "sample_weight"
    fitted = clone(estimator).fit(data.x[index], y, **{key: weight})
    return BlinkClassifier(fitted, labels, data.features)


def predict(model, x):
    probs = model.predict_proba(x)
    return np.where(
        probs.max(axis=1) >= 0.7, model.classes_[probs.argmax(axis=1)], "uncertain"
    )


def metrics(y, pred, labels):
    axis = list(dict.fromkeys([*labels, "uncertain"]))
    return {
        "accuracy": float(accuracy_score(y, pred)),
        "macro_f1": float(
            f1_score(y, pred, labels=labels, average="macro", zero_division=0)
        ),
        "per_class": classification_report(
            y, pred, labels=labels, output_dict=True, zero_division=0
        ),
        "confusion": confusion_matrix(y, pred, labels=axis).tolist(),
        "confusion_labels": axis,
        "uncertain_predictions": int(np.sum(pred == "uncertain")),
    }


def train(files, destination, *, algorithm=None, test_size=0.2, estimators=None,
          activate=True, dataset_ids=()):
    models = candidates()
    if algorithm is not None:
        if algorithm not in models:
            raise ValueError("The selected algorithm is unavailable.")
        models = {algorithm: models[algorithm]}
    if test_size not in (0.1, 0.2, 0.3):
        raise ValueError("Choose a supported participant split.")
    if estimators is not None and not 1 <= estimators <= 500:
        raise ValueError("Choose between 1 and 500 estimators.")
    data = read_dataset(files)
    dev, test, splits = partitions(data, test_size)
    baseline = np.where(
        data.x[:, 0] >= data.thresholds[:, 1],
        "long",
        np.where(data.x[:, 0] >= data.thresholds[:, 0], "short", "natural"),
    )
    summaries = {"Calibrated rules": metrics(data.y[dev], baseline[dev], data.labels)}
    tuned = {}
    params = {}
    for name, (base, param, values) in models.items():
        if estimators is not None and "n_estimators" in base.get_params():
            base.set_params(n_estimators=estimators)
        best = -1
        for value in values:
            estimator = clone(base).set_params(**{param: value})
            preds = np.empty(len(data.y), dtype=object)
            for tr, val in splits:
                preds[val] = predict(fit_model(estimator, data, tr), data.x[val])
            summary = metrics(data.y[dev], preds[dev], data.labels)
            if summary["macro_f1"] > best:
                best = summary["macro_f1"]
                summaries[name] = summary
                tuned[name] = estimator
                params[name] = {param: value}
    winner = max(tuned, key=lambda k: summaries[k]["macro_f1"])
    final = fit_model(tuned[winner], data, dev)
    start = perf_counter_ns()
    output = np.array(
        [predict(final, sample.reshape(1, -1))[0] for sample in data.x[test]]
    )
    latency_ms = (perf_counter_ns() - start) / 1e6 / len(test)
    version = (
        datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
        + "-"
        + uuid.uuid4().hex[:8]
    )
    report = {
        "selected": winner,
        "training": {
            "algorithm": algorithm or "Compare all",
            "test_fraction": test_size,
            "estimators": estimators,
            "datasets": list(dataset_ids),
        },
        "version": version,
        "participants": len(set(data.groups)),
        "events": len(data.y),
        "labels": data.labels,
        "features": data.features,
        "models": summaries,
        "hyperparameters": params,
        "development_events": len(dev),
        "development_participants": len(set(data.groups[dev])),
        "validation_folds": len(splits),
        "test_events": len(test),
        "test_participants": len(set(data.groups[test])),
        "class_counts": dict(Counter(data.y.tolist())),
        "held_out": {
            winner: metrics(data.y[test], output, data.labels),
            "Calibrated rules": metrics(data.y[test], baseline[test], data.labels),
        },
        "mean_single_event_inference_ms": latency_ms,
        "confidence_threshold": 0.7,
        "evaluation": "Model comparison uses grouped validation on development participants. The serialized winner is trained only on development participants and tested once on independent participants. Rates per minute and text accuracy require separate timed field trials.",
    }
    directory = Path(destination) / "models"
    directory.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=directory, prefix=".training-") as tmp:
        staging = Path(tmp) / "result"
        staging.mkdir()
        artifact = staging / "classifier.joblib"
        joblib.dump(final, artifact)
        with artifact.open("rb") as stream:
            report["artifact_sha256"] = hashlib.file_digest(stream, "sha256").hexdigest()
        (staging / "metrics.json").write_text(json.dumps(report, indent=2), encoding="utf8")
        staging.rename(directory / version)
    if activate:
        publish_active(report, destination)
    return report


def publish_active(report, destination):
    destination = Path(destination)
    pointer = destination / (".manifest-" + uuid.uuid4().hex + ".tmp")
    try:
        pointer.write_text(json.dumps(report, indent=2), encoding="utf8")
        pointer.replace(destination / "metrics.json")
    finally:
        pointer.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", nargs="+", type=Path)
    args = parser.parse_args()
    # Import under the canonical module name so joblib artifacts also load in the server.
    publish = importlib.import_module("blinkvaani.train").train

    print(json.dumps(publish(args.csv, storage.DATA), indent=2))


if __name__ == "__main__":
    main()
