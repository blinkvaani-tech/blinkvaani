"""Measured, access-controlled management reports. Only opted-in research contributes."""
import csv
import html
import io
import json
import time
from collections import Counter
from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Query, Request
from fastapi.responses import HTMLResponse, Response
from openpyxl import Workbook

from . import storage

router = APIRouter(prefix="/api/admin/analytics", tags=["Administration analytics"])
Period = Literal["day", "week", "month"]
Topic = Literal["communication", "research", "models", "system"]
PERIODS = {"day": (24, 3600), "week": (7, 86400), "month": (30, 86400)}
PERIOD_NAMES = {"day": "Last 24 hours", "week": "Last 7 days", "month": "Last 30 days"}
STARTED = time.monotonic()


def administrator(req, con):
    from .api import user

    return user(req, con, "admin")


def activity(con, period, now):
    count, step = PERIODS[period]
    start = (int(now) // step - count + 1) * step
    series = []
    for n in range(count):
        stamp = datetime.fromtimestamp(start + n * step, UTC)
        series.append({"label": stamp.strftime("%d %b %H:00" if period == "day" else "%d %b"),
                       "users": 0, "caregivers": 0, "sessions": 0, "messages": 0, "requests": 0})
    # Floor by integer division of the integer seconds, on both SQLite and PostgreSQL.
    sources = (
        ("accounts", "created_at", "users", " AND role='user'"),
        ("accounts", "created_at", "caregivers", " AND role='caregiver'"),
        ("communication_sessions", "started", "sessions", ""),
        ("messages", "at", "messages", ""),
        ("deliveries", "at", "requests", " AND kind='help'"),
    )
    for table, column, key, condition in sources:
        # Source expressions above are fixed and all time values are bound.
        sql = (f"SELECT CAST(FLOOR(({column} - ?) / ?) AS INTEGER),COUNT(*) FROM {table} "
               f"WHERE {column}>=? AND {column}<=?{condition} GROUP BY 1")
        for bucket, number in con.execute(sql, (start, float(step), start, now)):
            series[min(max(bucket, 0), count - 1)][key] += number
    undated = con.execute(
        "SELECT COUNT(*) FROM accounts WHERE created_at IS NULL AND role IN ('user','caregiver')"
    ).fetchone()[0]
    return {"series": series, "undated_registrations": undated}


def catalog():
    from .admin_ml import db_has_ml_tables

    entries_by_version = {}
    for path in sorted((storage.DATA / "models").glob("*/metrics.json"), reverse=True):
        try:
            value = json.loads(path.read_text(encoding="utf8"))
        except (ValueError, OSError):
            continue
        if isinstance(value, dict) and value.get("version") == path.parent.name and (path.parent / "classifier.joblib").is_file():
            entries_by_version[path.parent.name] = value
    with storage.db() as con:
        if db_has_ml_tables(con):
            for row in con.execute("SELECT version,metadata_json FROM ml_models"):
                if row["version"] not in entries_by_version:
                    try:
                        entries_by_version[row["version"]] = json.loads(row["metadata_json"])
                    except ValueError:
                        continue
    return [entries_by_version[k] for k in sorted(entries_by_version, reverse=True)]


def ratio(numerator, denominator, factor=1):
    return round(factor * numerator / denominator, 3) if denominator else None


def research(con):
    classes = ("natural", "short", "long")
    matrix = {c: Counter() for c in classes}
    kinds = Counter()
    idle_events = idle_seconds = tracked = elapsed = output_words = phrase_seconds = 0
    word_errors = phrase_count = 0
    for row in con.execute(
        "SELECT t.result_json FROM research_trials t JOIN research_aggregate_consents c "
        "ON t.owner=c.owner AND t.session_id=c.session_id"
    ):
        trial = json.loads(row[0])
        kind = trial["type"].lower()
        kinds[kind] += 1
        tracked += trial["tracked_seconds"]
        elapsed += trial["seconds"]
        if kind == "phrase" and trial["seconds"] > 0:
            output_words += len(trial["output"].split())
            phrase_seconds += trial["seconds"]
            if isinstance(trial["word_error_percent"], (int, float)):
                word_errors += trial["word_error_percent"]
                phrase_count += 1
        elif kind == "idle":
            idle_events += trial["detected_symbols"]
            idle_seconds += trial["tracked_seconds"]
        elif kind in classes:
            for predicted in classes:
                matrix[kind][predicted] += trial[predicted + "_events"]
            matrix[kind]["other"] += trial["rejected_events"] + trial["command_events"] + trial["missed_events"]
    correct = sum(matrix[k][k] for k in classes)
    prompted = sum(sum(row.values()) for row in matrix.values())
    breakdown = []
    for k in classes:
        counts = matrix[k]
        predictions = sum(matrix[actual][k] for actual in classes)
        breakdown.append({
            "class": k.title(), "prompts": sum(counts.values()), "correct": counts[k],
            "precision": ratio(counts[k], predictions, 100),
            "recall": ratio(counts[k], sum(counts.values()), 100),
        })
    return {
        "trials": sum(kinds.values()), "phrase_trials": kinds["phrase"], "idle_trials": kinds["idle"],
        "prompts": prompted, "accuracy": ratio(correct, prompted, 100), "classes": breakdown,
        "words_per_minute": ratio(output_words, phrase_seconds, 60),
        "false_per_minute": ratio(idle_events, idle_seconds, 60),
        "idle_tracked_minutes": round(idle_seconds / 60, 3), "idle_symbols": idle_events,
        "tracking": ratio(tracked, elapsed, 100), "mean_word_error": ratio(word_errors, phrase_count),
    }


def process_health(con):
    start = time.perf_counter()
    con.execute("SELECT 1").fetchone()
    return {
        "database_query_ms": round((time.perf_counter() - start) * 1000, 3),
        "uptime_seconds": int(time.monotonic() - STARTED),
        "api": "Available",
        "database": "Available",
    }


@router.get("/overview")
def overview(req: Request, period: Period = "week"):
    with storage.db() as con:
        administrator(req, con)
        counts = con.execute(
            "SELECT COUNT(CASE WHEN role='user' THEN 1 END),COUNT(CASE WHEN role='caregiver' THEN 1 END),"
            "COUNT(CASE WHEN active=1 THEN 1 END) FROM accounts"
        ).fetchone()
        sessions = con.execute("SELECT COUNT(*) FROM communication_sessions").fetchone()[0]
        return {
            "users": counts[0], "caregivers": counts[1], "active": counts[2], "sessions": sessions,
            "models": len(catalog()), "activity": activity(con, period, time.time()),
            "recent": storage.rows(con.execute("SELECT event,at FROM audit ORDER BY id DESC LIMIT 8")),
        }


@router.get("/feedback")
def feedback(req: Request, status: Literal["all", "open", "resolved"] = "open", offset: int = Query(0, ge=0)):
    with storage.db() as con:
        administrator(req, con)
        where = "" if status == "all" else " WHERE resolved=?"
        params = [] if status == "all" else [int(status == "resolved")]
        rows = storage.rows(con.execute(
            "SELECT id,body,at,resolved FROM feedback" + where + " ORDER BY id DESC LIMIT 26 OFFSET ?",
            [*params, offset],
        ))
        return {"items": rows[:25], "more": len(rows) > 25}


def section(title, columns, rows):
    return {"title": title, "columns": columns, "rows": rows}


def build_report(con, topic, period):
    now = time.time()
    notes = []
    if topic == "communication":
        data = activity(con, period, now)
        columns = ["UTC interval", "User registrations", "Caregiver registrations", "Communication sessions", "Saved messages", "Assistance requests"]
        sections = [section(PERIOD_NAMES[period], columns, [
            [r[k] for k in ("label", "users", "caregivers", "sessions", "messages", "requests")]
            for r in data["series"]
        ])]
        title = "Communication analytics"
        notes = [f"{data['undated_registrations']} current accounts have no recorded registration date.",
                 "Counts reflect records currently retained. The latest UTC interval is in progress."]
    elif topic == "research":
        data = research(con)
        sections = [
            section("Field trial measurements", ["Measurement", "Value"], [
                ["Included trials", data["trials"]], ["Phrase trials", data["phrase_trials"]],
                ["Idle trials", data["idle_trials"]], ["Prompted blink observations", data["prompts"]],
                ["Prompted blink accuracy (%)", data["accuracy"]], ["Words per minute", data["words_per_minute"]],
                ["Mean word error by phrase trial (%)", data["mean_word_error"]],
                ["Idle tracked minutes", data["idle_tracked_minutes"]], ["Idle symbols", data["idle_symbols"]],
                ["False activations per tracked idle minute", data["false_per_minute"]],
                ["Tracking availability (%)", data["tracking"]],
            ]),
            section("Prompted blink classes", ["Class", "Observations", "Correct", "Precision (%)", "Recall (%)"], [
                [r[k] for k in ("class", "prompts", "correct", "precision", "recall")] for r in data["classes"]
            ]),
        ]
        title = "Field trial analytics"
        notes = [
            (
                "Includes trials whose owners explicitly authorized aggregate reporting. "
                "Withdrawn trials are excluded from future reports. Missing rates have no observations or exposure."
            ),
        ]
    elif topic == "models":
        title = "Model performance"
        rows = []
        for run in catalog():
            for name, evaluation in run.get("held_out", {}).items():
                rows.append([run["version"], name, run.get("test_events"), run.get("test_participants"),
                             evaluation.get("accuracy"), evaluation.get("macro_f1"),
                             run.get("mean_single_event_inference_ms") if name == run.get("selected") else None])
        sections = [section("Independent test participants",
                            ["Version", "Classifier", "Test events", "Test participants", "Accuracy (0–1)", "Macro F1 (0–1)", "Mean inference (ms)"], rows)]
        notes = ["Results appear after a model completes participant-separated evaluation."]
    else:
        title = "System performance"
        health = process_health(con)
        sections = [section("Current service checks", ["Measurement", "Value"], [
            ["API", health["api"]], ["Database", health["database"]],
            ["Database probe (ms)", health["database_query_ms"]], ["Application uptime (seconds)", health["uptime_seconds"]],
        ])]
    return {"title": title, "generated_at": datetime.fromtimestamp(now, UTC).isoformat(timespec="seconds"),
            "sections": sections, "notes": notes}


def report_lines(report):
    yield [report["title"]]
    yield ["Generated (UTC)", report["generated_at"]]
    for part in report["sections"]:
        yield []
        yield [part["title"]]
        yield part["columns"]
        yield from part["rows"]
    yield []
    for note in report["notes"]:
        yield [note]


def rendered(value):
    return html.escape(str(value)) if value is not None else "Not yet measured"


def printable(report):
    parts = [
        '<!doctype html><html lang="en"><meta charset="utf-8"><title>BlinkVaani report</title>',
        '<style>body{font:15px/1.5 system-ui;max-width:1100px;margin:2rem auto;padding:0 1rem}table{border-collapse:collapse;width:100%}td,th{padding:.4rem;border-bottom:1px solid #aaa;text-align:left}button{padding:.6rem 1rem}@media print{button{display:none}tr{break-inside:avoid}}</style>',
        '<main><button onclick="window.print()">Print / Save PDF</button><h1>' + rendered(report["title"]) + '</h1>',
        '<p>BlinkVaani AI · Generated ' + rendered(report["generated_at"]) + '</p>',
    ]
    for part in report["sections"]:
        parts += ["<h2>" + rendered(part["title"]) + "</h2><table><thead><tr>",
                  "".join("<th>" + rendered(v) + "</th>" for v in part["columns"]), "</tr></thead><tbody>"]
        for row in part["rows"]:
            parts.append("<tr>" + "".join("<td>" + rendered(v) + "</td>" for v in row) + "</tr>")
        parts.append("</tbody></table>")
    parts.extend("<p>" + rendered(note) + "</p>" for note in report["notes"])
    parts.append("</main></html>")
    return HTMLResponse("".join(parts))


@router.get("/report")
def report(req: Request, topic: Topic = "communication", period: Period = "week",
           format: Literal["json", "csv", "xlsx", "print"] = "json"):
    with storage.db() as con:
        administrator(req, con)
        data = build_report(con, topic, period)
    if format == "json":
        return data
    if format == "print":
        return printable(data)
    headers = {"Content-Disposition": f'attachment; filename="blinkvaani-{topic}.{format}"'}
    if format == "csv":
        stream = io.StringIO(newline="")
        writer = csv.writer(stream)
        for row in report_lines(data):
            writer.writerow(["'" + v if isinstance(v, str) and v.lstrip().startswith(("=", "+", "-", "@")) else v for v in row])
        return Response(stream.getvalue().encode("utf-8-sig"), media_type="text/csv", headers=headers)
    stream = io.BytesIO()
    book = Workbook()
    sheet = book.active
    sheet.title = "Administration report"
    for row in report_lines(data):
        sheet.append(row)
        for cell in sheet[sheet.max_row]:
            if isinstance(cell.value, str):
                cell.data_type = "s"
    for column in sheet.columns:
        sheet.column_dimensions[column[0].column_letter].width = min(64, max(15, max(len(str(c.value or "")) for c in column) + 2))
    book.save(stream)
    return Response(stream.getvalue(), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers=headers)

