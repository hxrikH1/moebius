"""Generates clean, ready-to-parse A4 landscape weekly training plan PDF templates (EN, IT, DE).

Every generated PDF conforms 100% to `moebius.pdf_parser.parse_plan_pdf`:
- Header above the table with Week (`CW` / `Settimana` / `KW`) and Season (`Season` / `Stagione` / `Saison`).
- 7 aligned weekday columns (`Monday..Sunday`, `Lunedì..Domenica`, `Montag..Sonntag`) with `DD.MM.YYYY` dates.
- Full-width horizontal rule splitting Morning (top half) and Afternoon (bottom half).
- Semantic RGB text colors (black = training/team/meal, red = match/travel, blue = physio/individual,
  orange = media/club, purple = U23/Primavera, green = day off) and meeting-time notes (`Meet:` / `Ritrovo:` / `Treff:`).

Usage:
    python -m moebius.template_pdf
"""

from __future__ import annotations

import os
from typing import Dict, List, Tuple

from . import config

RGB = Tuple[float, float, float]

BLACK: RGB = (0.08, 0.10, 0.14)
BLUE: RGB = (0.11, 0.33, 0.91)
RED: RGB = (0.83, 0.15, 0.22)
GREEN: RGB = (0.04, 0.49, 0.34)
ORANGE: RGB = (0.76, 0.38, 0.04)
PURPLE: RGB = (0.48, 0.20, 0.78)


def _pdf_escape(text: str) -> bytes:
    raw = text.encode("cp1252", errors="replace")
    return (
        raw.replace(b"\\", b"\\\\")
        .replace(b"(", b"\\(")
        .replace(b")", b"\\)")
    )


def build_template_pdf(
    title: str,
    subtitle: str,
    columns: List[Tuple[str, str, List[List[Tuple[str, RGB]]], List[List[Tuple[str, RGB]]]]],
) -> bytes:
    """Render a clean A4 Landscape (842 x 595 pt) vector PDF schedule.

    `columns`: list of 7 tuples `(weekday_name, dd_mm_yyyy, morning_blocks, afternoon_blocks)`
    where each block is a list of `(line_text, (r, g, b))` lines.
    """
    width, height = 842.0, 595.0
    margin_x = 32.0
    table_w = width - 2 * margin_x
    col_w = table_w / len(columns)

    table_top = 86.0       # distance from top of page
    header_h = 40.0
    body_top = table_top + header_h
    divider_top = 338.0    # horizontal rule between Morning and Afternoon
    table_bottom = 560.0

    ops: List[bytes] = []

    def rect_fill(x: float, y_top: float, w: float, h: float, rgb: RGB) -> None:
        pdf_y = height - (y_top + h)
        ops.append(
            f"{rgb[0]:.3f} {rgb[1]:.3f} {rgb[2]:.3f} rg {x:.2f} {pdf_y:.2f} {w:.2f} {h:.2f} re f".encode("ascii")
        )

    def rect_stroke(x: float, y_top: float, w: float, h: float, rgb: RGB, lw: float = 0.8) -> None:
        pdf_y = height - (y_top + h)
        ops.append(
            f"{rgb[0]:.3f} {rgb[1]:.3f} {rgb[2]:.3f} RG {lw:.2f} w {x:.2f} {pdf_y:.2f} {w:.2f} {h:.2f} re S".encode("ascii")
        )

    def line(x1: float, y1_top: float, x2: float, y2_top: float, rgb: RGB, lw: float = 0.8) -> None:
        py1 = height - y1_top
        py2 = height - y2_top
        ops.append(
            f"{rgb[0]:.3f} {rgb[1]:.3f} {rgb[2]:.3f} RG {lw:.2f} w {x1:.2f} {py1:.2f} m {x2:.2f} {py2:.2f} l S".encode("ascii")
        )

    def text(x: float, y_top: float, txt: str, size: float = 9.5, bold: bool = False, rgb: RGB = BLACK) -> None:
        font = "/F2" if bold else "/F1"
        pdf_y = height - y_top
        ops.append(
            f"BT {font} {size:.1f} Tf {rgb[0]:.3f} {rgb[1]:.3f} {rgb[2]:.3f} rg "
            f"1 0 0 1 {x:.2f} {pdf_y:.2f} Tm (".encode("ascii")
            + _pdf_escape(txt)
            + b") Tj ET"
        )

    # Top document title & metadata (above weekday headers so parser treats it strictly as header)
    text(margin_x, 38.0, title, size=15.0, bold=True, rgb=BLACK)
    text(margin_x, 56.0, subtitle, size=10.0, bold=False, rgb=(0.32, 0.36, 0.44))

    # Header bar background
    rect_fill(margin_x, table_top, table_w, header_h, (0.94, 0.95, 0.97))

    # Vertical column lines & column contents
    for idx, (day_name, date_str, morning_blocks, afternoon_blocks) in enumerate(columns):
        col_x = margin_x + idx * col_w
        if idx > 0:
            line(col_x, table_top, col_x, table_bottom, (0.82, 0.85, 0.90), lw=0.7)

        # Weekday & Date centered-left inside column header
        pad_x = col_x + 8.0
        text(pad_x, table_top + 16.0, day_name, size=10.5, bold=True, rgb=BLACK)
        text(pad_x, table_top + 31.0, date_str, size=9.0, bold=False, rgb=(0.35, 0.40, 0.48))

        # Morning blocks
        y_cur = body_top + 18.0
        for block in morning_blocks:
            for line_idx, (line_txt, color) in enumerate(block):
                text(pad_x, y_cur, line_txt, size=9.2, bold=(line_idx == 0), rgb=color)
                y_cur += 12.5
            y_cur += 11.0  # paragraph break (> 1.75 * font_size) between distinct events

        # Afternoon blocks (below horizontal divider)
        y_cur = divider_top + 20.0
        for block in afternoon_blocks:
            for line_idx, (line_txt, color) in enumerate(block):
                text(pad_x, y_cur, line_txt, size=9.2, bold=(line_idx == 0), rgb=color)
                y_cur += 12.5
            y_cur += 11.0

    # Table borders & full-width horizontal morning/afternoon divider
    line(margin_x, body_top, margin_x + table_w, body_top, (0.72, 0.76, 0.83), lw=0.9)
    line(margin_x, divider_top, margin_x + table_w, divider_top, (0.45, 0.50, 0.58), lw=1.2)
    rect_stroke(margin_x, table_top, table_w, table_bottom - table_top, (0.65, 0.70, 0.78), lw=1.0)

    stream = b"\n".join(ops)
    objects: List[bytes] = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        (
            f"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {width:.0f} {height:.0f}] "
            f"/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n"
        ).encode("ascii"),
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n",
        f"6 0 obj\n<< /Length {len(stream)} >>\nstream\n".encode("ascii") + stream + b"\nendstream\nendobj\n",
    ]

    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)

    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    pdf.extend(
        f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return bytes(pdf)


def sample_templates() -> Dict[str, bytes]:
    """Build ready-to-upload English, Italian, and German weekly plan template PDFs."""
    en_cols = [
        (
            "Monday",
            "07.12.2026",
            [
                [("09:30", BLACK), ("Activation", BLACK)],
                [("10:00", BLACK), ("Video Briefing", BLACK)],
                [("10:30", BLACK), ("Pitch Training", BLACK), ("Pitch 1", BLACK)],
                [("12:30", BLACK), ("Team Lunch", BLACK)],
            ],
            [
                [("Physio Treatment", BLUE)],
            ],
        ),
        (
            "Tuesday",
            "08.12.2026",
            [
                [("09:45", BLACK), ("Gym Strength", BLACK)],
                [("11:00", BLACK), ("Pitch Training", BLACK)],
                [("12:45", BLACK), ("Team Lunch", BLACK)],
            ],
            [
                [("15:00", BLACK), ("Individual Session", BLUE)],
            ],
        ),
        (
            "Wednesday",
            "09.12.2026",
            [
                [("Day Off", GREEN)],
            ],
            [],
        ),
        (
            "Thursday",
            "10.12.2026",
            [
                [("10:30", BLACK), ("Tactical Training", BLACK), ("Meet: 09:45", BLACK)],
                [("12:30", BLACK), ("Team Lunch", BLACK)],
            ],
            [
                [("14:00", ORANGE), ("Press Conference", ORANGE)],
            ],
        ),
        (
            "Friday",
            "11.12.2026",
            [
                [("10:30", BLACK), ("Activation", BLACK)],
                [("11:00", BLACK), ("Final Pitch Session", BLACK)],
                [("12:30", BLACK), ("Team Lunch", BLACK)],
            ],
            [
                [("16:00", RED), ("Bus Departure Hotel", RED)],
            ],
        ),
        (
            "Saturday",
            "12.12.2026",
            [
                [("10:30", BLACK), ("Activation", BLACK)],
                [("11:30", BLACK), ("Pre-Match Brunch", BLACK)],
            ],
            [
                [("15:30", RED), ("Athletic Club (H)", RED), ("Meet: 13:45", RED)],
                [("14:00", PURPLE), ("U23 vs. North FC", PURPLE)],
            ],
        ),
        (
            "Sunday",
            "13.12.2026",
            [
                [("10:00", BLACK), ("Recovery Run", BLACK)],
                [("11:00", BLUE), ("Physio & Rehab", BLUE)],
            ],
            [],
        ),
    ]

    it_cols = [
        (
            "Lunedì",
            "07.12.2026",
            [
                [("09:30", BLACK), ("Attivazione", BLACK)],
                [("10:00", BLACK), ("Riunione video", BLACK)],
                [("10:30", BLACK), ("Allenamento", BLACK), ("Campo 1", BLACK)],
                [("12:30", BLACK), ("Pranzo squadra", BLACK)],
            ],
            [
                [("Fisioterapia", BLUE)],
            ],
        ),
        (
            "Martedì",
            "08.12.2026",
            [
                [("09:45", BLACK), ("Palestra Forza", BLACK)],
                [("11:00", BLACK), ("Allenamento tattico", BLACK)],
                [("12:45", BLACK), ("Pranzo", BLACK)],
            ],
            [
                [("15:00", BLUE), ("Seduta individuale", BLUE)],
            ],
        ),
        (
            "Mercoledì",
            "09.12.2026",
            [
                [("Giorno libero", GREEN)],
            ],
            [],
        ),
        (
            "Giovedì",
            "10.12.2026",
            [
                [("10:30", BLACK), ("Allenamento", BLACK), ("Ritrovo: 09:45", BLACK)],
                [("12:30", BLACK), ("Pranzo", BLACK)],
            ],
            [
                [("14:00", ORANGE), ("Conferenza stampa", ORANGE)],
            ],
        ),
        (
            "Venerdì",
            "11.12.2026",
            [
                [("10:30", BLACK), ("Attivazione", BLACK)],
                [("11:00", BLACK), ("Rifinitura", BLACK)],
                [("12:30", BLACK), ("Pranzo", BLACK)],
            ],
            [
                [("16:00", RED), ("Partenza ritiro", RED)],
            ],
        ),
        (
            "Sabato",
            "12.12.2026",
            [
                [("10:30", BLACK), ("Attivazione", BLACK)],
                [("11:30", BLACK), ("Brunch squadra", BLACK)],
            ],
            [
                [("15:30", RED), ("AC Ospite (C)", RED), ("Ritrovo: 13:45", RED)],
                [("14:00", PURPLE), ("Primavera vs. Nord", PURPLE)],
            ],
        ),
        (
            "Domenica",
            "13.12.2026",
            [
                [("10:00", BLACK), ("Scarico", BLACK)],
                [("11:00", BLUE), ("Fisioterapia", BLUE)],
            ],
            [],
        ),
    ]

    de_cols = [
        (
            "Montag",
            "07.12.2026",
            [
                [("09:30 Uhr", BLACK), ("Aktivierung", BLACK)],
                [("10:00 Uhr", BLACK), ("Besprechung", BLACK)],
                [("10:30 Uhr", BLACK), ("Training", BLACK), ("Platz 1", BLACK)],
                [("12:30 Uhr", BLACK), ("Mittagessen", BLACK)],
            ],
            [
                [("Physio & Behandlung", BLUE)],
            ],
        ),
        (
            "Dienstag",
            "08.12.2026",
            [
                [("09:45 Uhr", BLACK), ("Kraft & Athletik", BLACK)],
                [("11:00 Uhr", BLACK), ("Training", BLACK)],
                [("12:45 Uhr", BLACK), ("Essen", BLACK)],
            ],
            [
                [("15:00 Uhr", BLUE), ("Individuell", BLUE)],
            ],
        ),
        (
            "Mittwoch",
            "09.12.2026",
            [
                [("Frei", GREEN)],
            ],
            [],
        ),
        (
            "Donnerstag",
            "10.12.2026",
            [
                [("10:30 Uhr", BLACK), ("Training", BLACK), ("Treff: 09:45", BLACK)],
                [("12:30 Uhr", BLACK), ("Essen", BLACK)],
            ],
            [
                [("14:00 Uhr", ORANGE), ("Pressekonferenz", ORANGE)],
            ],
        ),
        (
            "Freitag",
            "11.12.2026",
            [
                [("10:30 Uhr", BLACK), ("Aktivierung", BLACK)],
                [("11:00 Uhr", BLACK), ("Abschlusstraining", BLACK)],
                [("12:30 Uhr", BLACK), ("Essen", BLACK)],
            ],
            [
                [("16:00 Uhr", RED), ("Abfahrt Hotel", RED)],
            ],
        ),
        (
            "Samstag",
            "12.12.2026",
            [
                [("10:30 Uhr", BLACK), ("Aktivierung", BLACK)],
                [("11:30 Uhr", BLACK), ("Brunch", BLACK)],
            ],
            [
                [("15:30 Uhr", RED), ("SV Gegner (H)", RED), ("Treff: 13:45", RED)],
                [("14:00 Uhr", PURPLE), ("U23 vs. Nord", PURPLE)],
            ],
        ),
        (
            "Sonntag",
            "13.12.2026",
            [
                [("10:00 Uhr", BLACK), ("Auslaufen", BLACK)],
                [("11:00 Uhr", BLUE), ("Physio", BLUE)],
            ],
            [],
        ),
    ]

    return {
        "weekly_plan_template_en.pdf": build_template_pdf(
            "FIRST TEAM WEEKLY PLAN - CW 50",
            "Season 2026/27 | 07.12.2026 - 13.12.2026",
            en_cols,
        ),
        "weekly_plan_template_it.pdf": build_template_pdf(
            "PROGRAMMA SETTIMANALE PRIMA SQUADRA - Settimana 50",
            "Stagione 2026/27 | 07.12.2026 - 13.12.2026",
            it_cols,
        ),
        "weekly_plan_template_de.pdf": build_template_pdf(
            "TRAININGSPLAN LIZENZMANNSCHAFT - KW 50",
            "Saison 2026/27 | 07.12.2026 - 13.12.2026",
            de_cols,
        ),
    }


def write_templates(out_dir: str | None = None) -> List[str]:
    target_dir = out_dir or os.path.join(config.ROOT_DIR, "templates")
    os.makedirs(target_dir, exist_ok=True)
    written: List[str] = []
    for fname, pdf_bytes in sample_templates().items():
        path = os.path.join(target_dir, fname)
        with open(path, "wb") as f:
            f.write(pdf_bytes)
        written.append(path)
    return written


if __name__ == "__main__":
    for p in write_templates():
        print(f"Generated template: {p}")
