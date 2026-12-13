"""Pytest fixtures and pure-Python vector PDF schedule builder (100% local, no browser required)."""

from __future__ import annotations

import os
import sys
import tempfile
from typing import List, Tuple

TEMP_DIR = tempfile.mkdtemp(prefix="moebius_test_")
os.environ.update(
    MOEBIUS_DATA_DIR=TEMP_DIR,
    MOEBIUS_DB_ENGINE="memory",
    MOEBIUS_DB_HOST="127.0.0.1",
    MOEBIUS_AUTH="0",
    MOEBIUS_SCHEDULER="0",
    MOEBIUS_SECRET_PATH=os.path.join(TEMP_DIR, ".secret"),
    MOEBIUS_BACKUP_DIR=os.path.join(TEMP_DIR, "backups"),
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

import pytest
from fastapi.testclient import TestClient

from moebius import config, db, main


@pytest.fixture(autouse=True)
def fresh_store():
    config.REQUIRE_LOCAL_AUTH = False
    config.DB_ENGINE = "memory"
    db.reset_memory_db()
    yield


@pytest.fixture
def client():
    with TestClient(main.app, headers={"x-moebius": "1"}, base_url="http://localhost") as c:
        yield c


def _pdf_escape(text: str) -> bytes:
    raw = text.encode("cp1252", errors="replace")
    return (
        raw.replace(b"\\", b"\\\\")
        .replace(b"(", b"\\(")
        .replace(b")", b"\\)")
    )


def build_vector_plan_pdf(
    header: str,
    columns: List[Tuple[str, str, List[Tuple[str, Tuple[float, float, float]]], List[Tuple[str, Tuple[float, float, float]]]]],
    draw_divider: bool = True,
) -> bytes:
    """Create a real vector PDF (842 x 595 landscape A4) readable by pdfplumber and pypdfium2."""
    width, height = 842, 595
    ops: List[bytes] = []

    def draw_text(x: float, y_from_top: float, txt: str, size: int = 10, rgb: Tuple[float, float, float] = (0, 0, 0)):
        pdf_y = height - y_from_top
        r, g, b = rgb
        ops.append(
            f"BT /F1 {size} Tf {r:.3f} {g:.3f} {b:.3f} rg 1 0 0 1 {x:.1f} {pdf_y:.1f} Tm (".encode("ascii")
            + _pdf_escape(txt)
            + b") Tj ET"
        )

    draw_text(45, 36, header, size=13, rgb=(0, 0, 0))

    col_w = 108.0
    start_x = 42.0
    head_y = 75.0
    divider_y_top = 310.0

    table_right = start_x + col_w * len(columns)
    ops.append(f"0.2 0.2 0.2 RG 1 w {start_x:.1f} {height - 520:.1f} {col_w * len(columns):.1f} 460 re S".encode("ascii"))
    if draw_divider:
        div_pdf_y = height - divider_y_top
        ops.append(f"0 0 0 RG 1.2 w {start_x:.1f} {div_pdf_y:.1f} m {table_right:.1f} {div_pdf_y:.1f} l S".encode("ascii"))

    for idx, (day_lbl, date_lbl, morning, afternoon) in enumerate(columns):
        cx = start_x + idx * col_w + 10.0
        draw_text(cx, head_y, day_lbl, size=11, rgb=(0, 0, 0))
        if date_lbl:
            draw_text(cx, head_y + 15.0, date_lbl, size=10, rgb=(0.2, 0.2, 0.2))

        y_cursor = 125.0
        for line_txt, color in morning:
            if line_txt == "":
                y_cursor += 12.0
                continue
            draw_text(cx, y_cursor, line_txt, size=10, rgb=color)
            y_cursor += 13.0

        y_cursor = 335.0 if draw_divider else (y_cursor + 24.0)
        for line_txt, color in afternoon:
            if line_txt == "":
                y_cursor += 12.0
                continue
            draw_text(cx, y_cursor, line_txt, size=10, rgb=color)
            y_cursor += 13.0

    stream_bytes = b"\n".join(ops)

    objects: List[bytes] = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        (
            f"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {width} {height}] "
            f"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n"
        ).encode("ascii"),
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
        f"5 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii") + stream_bytes + b"\nendstream\nendobj\n",
    ]

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)

    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(offsets)}\n".encode("ascii"))
    pdf.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    pdf.extend(
        f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return bytes(pdf)
