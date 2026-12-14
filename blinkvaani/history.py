from datetime import UTC, datetime
from io import BytesIO
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import Response
from openpyxl import Workbook
from pydantic import BaseModel, Field

from .storage import db, rows

router = APIRouter(prefix="/api/history", tags=["Private history"])


@router.get("")
def page(
    req: Request, offset: int = Query(0, ge=0), limit: int = Query(30, ge=1, le=100)
):
    from .api import user

    with db() as con:
        uid = user(req, con, "user")["id"]
        items = rows(
            con.execute(
                "SELECT id,body,at,favorite FROM messages WHERE owner=? ORDER BY id DESC LIMIT ? OFFSET ?",
                (uid, limit + 1, offset),
            )
        )
        return {"items": items[:limit], "more": len(items) > limit}


class Selection(BaseModel):
    ids: list[int] = Field(min_length=1, max_length=500)
    confirmed: Literal[True]


@router.post("/workbook")
def export(req: Request, data: Selection):
    from .api import user

    with db() as con:
        uid = user(req, con, "user")["id"]
        marks = ",".join("?" for _ in data.ids)
        items = rows(
            con.execute(
                f"SELECT body,at,favorite FROM messages WHERE owner=? AND id IN ({marks}) ORDER BY id DESC",
                [uid, *data.ids],
            )
        )
    if len(items) != len(set(data.ids)):
        raise HTTPException(404, "Selection has changed. Refresh history.")
    book = Workbook()
    sheet = book.active
    sheet.title = "Selected messages"
    sheet.append(["UTC time", "Message", "Favorite"])
    for r in items:
        sheet.append(
            [
                datetime.fromtimestamp(r["at"], UTC).isoformat(),
                r["body"],
                bool(r["favorite"]),
            ]
        )
        sheet.cell(sheet.max_row, 2).data_type = "s"
    sheet.freeze_panes = "A2"
    sheet.column_dimensions["B"].width = 70
    buf = BytesIO()
    book.save(buf)
    return Response(
        buf.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )
