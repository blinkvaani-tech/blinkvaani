from datetime import UTC, datetime
from io import BytesIO

from fastapi.responses import Response
from openpyxl import Workbook


def audit_workbook(events):
    book = Workbook()
    sheet = book.active
    sheet.title = "Audit log"
    sheet.append(["Time (UTC)", "Event"])
    for event in events:
        sheet.append(
            [
                datetime.fromtimestamp(event["at"], UTC).isoformat(),
                event["event"],
            ]
        )
        sheet.cell(sheet.max_row, 2).data_type = "s"
    sheet.freeze_panes = "A2"
    sheet.column_dimensions["A"].width = 30
    sheet.column_dimensions["B"].width = 60
    buf = BytesIO()
    book.save(buf)
    return Response(
        buf.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=blinkvaani-audit.xlsx"},
    )
