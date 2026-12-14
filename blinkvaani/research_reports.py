"""Participant trial export and explicitly saved account-scoped research records."""

import io
import json
import re
import time
from datetime import datetime
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response
from openpyxl import Workbook
from pydantic import BaseModel, ConfigDict, Field, model_validator

from .storage import db

router = APIRouter(prefix="/api/research", tags=["Participant research"])


class Trial(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    participant: str = Field(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,39}$")
    session_id: UUID
    consent_at: datetime
    started_at: datetime
    calibration_id: str = Field(min_length=1, max_length=256)
    type: Literal["Phrase", "Idle", "Natural", "Short", "Long"]
    classifier: str = Field(min_length=1, max_length=100)
    target: str = Field(max_length=120)
    output: str = Field(max_length=4000)
    lighting: str = Field(max_length=40)
    glasses: str = Field(max_length=24)
    distance: str = Field(max_length=24)
    head_angle: str = Field(max_length=24)
    seconds: float = Field(ge=0)
    tracked_seconds: float = Field(ge=0)
    tracking_losses: int = Field(ge=0)
    interruptions: str = Field(max_length=32000)
    rejected_events: int = Field(ge=0)
    command_events: int = Field(ge=0)
    detected_symbols: int = Field(ge=0)
    natural_events: int = Field(ge=0)
    short_events: int = Field(ge=0)
    long_events: int = Field(ge=0)
    missed_events: int = Field(ge=0)
    edit_distance: int | Literal[""]
    character_error_percent: float | Literal[""]
    word_error_percent: float | Literal[""]
    words_per_minute: float | Literal[""]
    output_characters_per_minute: float | Literal[""]
    idle_symbols_per_tracked_minute: float | Literal[""]
    tracking_available_percent: float | Literal[""]
    mean_commit_latency_ms: float | Literal[""]

    @model_validator(mode="after")
    def check_observation(self):
        if (
            self.consent_at.tzinfo is None
            or self.started_at.tzinfo is None
            or self.consent_at > self.started_at
        ):
            raise ValueError(
                "Consent must be recorded by the trial start, including a time zone."
            )
        if (
            self.tracked_seconds > self.seconds
            or self.detected_symbols != self.short_events + self.long_events
        ):
            raise ValueError("Inconsistent tracking time or symbol count.")
        if (
            self.type == "Phrase"
            and not self.target.strip()
            or self.type != "Phrase"
            and (self.target or self.output)
        ):
            raise ValueError("Expected and observed text belong to phrase trials only.")
        for value in self.model_dump().values():
            if isinstance(value, str) and re.search(
                r"[\x00-\x08\x0b\x0c\x0e-\x1f]", value
            ):
                raise ValueError("Control characters cannot be exported.")
        return self


class Batch(BaseModel):
    trials: list[Trial] = Field(min_length=1, max_length=250)


def owner(req, con):
    from .api import user

    u = user(req, con)
    if u["role"] not in ("user", "admin"):
        raise HTTPException(
            403, "Research access requires a user or administrator account."
        )
    return u["id"]


@router.post("/save")
def save(req: Request, batch: Batch):
    with db() as con:
        uid = owner(req, con)
        for row in batch.trials:
            data = row.model_dump(mode="json")
            con.execute(
                "INSERT INTO research_trials(owner,session_id,participant,consent_at,started_at,result_json) VALUES(?,?,?,?,?,?) ON CONFLICT(owner,session_id) DO NOTHING",
                (
                    uid,
                    data["session_id"],
                    row.participant,
                    data["consent_at"],
                    data["started_at"],
                    json.dumps(data, ensure_ascii=False),
                ),
            )
    return {"count": len(batch.trials)}


@router.get("/saved")
def saved(req: Request, offset: int = 0):
    if offset < 0:
        raise HTTPException(422, "Invalid page offset.")
    with db() as con:
        uid = owner(req, con)
        rows = con.execute(
            "SELECT t.result_json,t.session_id,c.granted_at FROM research_trials t "
            "LEFT JOIN research_aggregate_consents c ON c.owner=t.owner AND c.session_id=t.session_id "
            "WHERE t.owner=? ORDER BY t.started_at DESC,t.session_id LIMIT 51 OFFSET ?",
            (uid, offset),
        ).fetchall()
    return {
        "trials": [json.loads(row[0]) for row in rows[:50]],
        "shared_ids": [row[1] for row in rows[:50] if row[2] is not None],
        "more": len(rows) > 50,
    }


class AggregateConsent(BaseModel):
    granted: bool


@router.post("/aggregate-consent/{session_id}")
def aggregate_consent(req: Request, session_id: UUID, consent: AggregateConsent):
    with db() as con:
        uid = owner(req, con)
        con.execute("BEGIN IMMEDIATE")
        key = (uid, str(session_id))
        if not con.execute(
            "SELECT 1 FROM research_trials WHERE owner=? AND session_id=?", key
        ).fetchone():
            raise HTTPException(404, "Saved trial unavailable.")
        if consent.granted:
            con.execute(
                "INSERT INTO research_aggregate_consents(owner,session_id,granted_at) VALUES(?,?,?) "
                "ON CONFLICT(owner,session_id) DO NOTHING",
                (*key, time.time()),
            )
        else:
            con.execute("DELETE FROM research_aggregate_consents WHERE owner=? AND session_id=?", key)
    return {"granted": consent.granted}


@router.post("/delete/{session_id}")
def delete(req: Request, session_id: UUID):
    with db() as con:
        uid = owner(req, con)
        con.execute(
            "DELETE FROM research_trials WHERE session_id=? AND owner=?",
            (str(session_id), uid),
        )
    return {"ok": True}


@router.post("/workbook")
def workbook(batch: Batch):
    book = Workbook()
    sheet = book.active
    sheet.title = "Field trials"
    sheet.append(list(Trial.model_fields))
    for trial in batch.trials:
        sheet.append(list(trial.model_dump(mode="json").values()))
        for cell in sheet[sheet.max_row]:
            if isinstance(cell.value, str):
                cell.data_type = "s"
    sheet.freeze_panes = "B2"
    sheet.auto_filter.ref = sheet.dimensions
    stream = io.BytesIO()
    book.save(stream)
    return Response(
        stream.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": "attachment; filename=blinkvaani-field-trials.xlsx",
            "Cache-Control": "no-store",
        },
    )
