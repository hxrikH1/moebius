"""Deterministic trilingual (English + German + Italian) PDF weekly training plan parser.

Extracts 7-day tabular club schedules without AI:
- Uses `pdfplumber` for word bounding boxes, font sizes, and table divider edges.
- Uses `pypdfium2` for accurate character-level RGB fill colors.
- Fixes font ligature quirks (`$` -> `ff`, NFKC normalization) and flags suspicious characters.
- Supports English (Monday..Sunday), German (Montag..Sonntag), and Italian (Lunedì..Domenica)
  headers, 12h/24h times, and meeting-time annotations (`Meet` / `Treff` / `Ritrovo`).
"""

from __future__ import annotations

import ctypes
import io
import logging
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import date, timedelta
from typing import Any, Dict, List, Optional, Tuple

import pdfplumber
import pypdfium2
import pypdfium2.raw as pdfium_c

log = logging.getLogger("moebius.pdf")

WEEKDAYS_EN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
WEEKDAY_ALIASES: Dict[str, int] = {
    "monday": 0, "mon": 0, "montag": 0, "lunedì": 0, "lunedi": 0, "lun": 0,
    "tuesday": 1, "tue": 1, "tues": 1, "dienstag": 1, "martedì": 1, "martedi": 1, "mar": 1,
    "wednesday": 2, "wed": 2, "mittwoch": 2, "mercoledì": 2, "mercoledi": 2, "mer": 2,
    "thursday": 3, "thu": 3, "thur": 3, "thurs": 3, "donnerstag": 3, "giovedì": 3, "giovedi": 3, "gio": 3,
    "friday": 4, "fri": 4, "freitag": 4, "venerdì": 4, "venerdi": 4, "ven": 4,
    "saturday": 5, "sat": 5, "samstag": 5, "sabato": 5, "sab": 5,
    "sunday": 6, "sun": 6, "sonntag": 6, "domenica": 6, "dom": 6,
}

MAX_PAGES = 4

DATE_RE = re.compile(r"\b(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})\b")
WEEK_RE = re.compile(r"\b(?:KW|CW|Week|Wk|Settimana|Sett\.?)\s*0?(\d{1,2})\b", re.I)
SEASON_RE = re.compile(r"(?:Saison|Season|Stagione)\s+(\d{4}\s*/\s*\d{2,4})", re.I)

_HOUR = r"(2[0-4]|[01]?\d)(?!\d)(?:[:.]([0-5]\d))?(?:\s*(am|pm))?"
TIME_LINE_RE = re.compile(
    r"^(?P<prefix>ab|ca\.?|circa|gegen|um|from|at|approx\.?|ore|dalle|alle)?\s*"
    + _HOUR
    + r"(?:\s*Uhr)?(?:\s*(?:-|–|—|bis|to|alle|fino\s+alle)\s*"
    + _HOUR
    + r")?(?P<uhr>\s*Uhr)?\s*(?P<rest>.*)$",
    re.I,
)
MEET_RE = re.compile(
    r"\b(?:Treff(?:punkt)?|Meet(?:ing)?(?:\s+time)?|Ritrovo|Convocazione|Appuntamento)\s*:?\s*(?:um\s*|at\s*|ore\s*|alle\s*)?"
    r"([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*(am|pm))?(?:\s*Uhr)?",
    re.I,
)


class PlanParseError(Exception):
    """User-facing error raised when a PDF cannot be parsed as a weekly plan."""


def clean_text(text: Optional[str]) -> str:
    """Normalize ligatures and repair broken `ff` -> `$` glyphs common in club PDF exports."""
    norm = unicodedata.normalize("NFKC", text or "")
    norm = re.sub(r"(?<=[A-Za-zÄÖÜäöüßÀÈÉÌÒÙàèéìòù])\$", "ff", norm)
    return re.sub(r"\s+", " ", norm).strip()


def has_suspicious_glyphs(text: str) -> bool:
    """Detect stray symbols or digits embedded inside alphabetic words."""
    return bool(
        re.search(
            r"[A-Za-zÄÖÜäöüßÀÈÉÌÒÙàèéìòù][^\w\s\-–/().,:;!?&'’+\"]|"
            r"[A-Za-zÄÖÜäöüßÀÈÉÌÒÙàèéìòù][0-9][A-Za-zäöüßàèéìòù]",
            text,
        )
    )


def color_name(value: Any) -> str:
    """Map an RGB/CMYK/grayscale tuple to a semantic color bucket."""
    if value is None:
        return "black"
    if isinstance(value, (int, float)):
        value = (value,)
    try:
        vals = [float(x) for x in value]
    except (TypeError, ValueError):
        return "black"
    if len(vals) == 1:
        return "black"
    if len(vals) == 4:
        c, m, y, k = vals
        vals = [(1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k)]
    if len(vals) != 3:
        return "black"
    r, g, b = vals
    high, low = max(vals), min(vals)
    if high - low < 0.15:
        return "black"
    delta = high - low
    if high == r:
        hue = ((g - b) / delta) % 6
    elif high == g:
        hue = (b - r) / delta + 2
    else:
        hue = (r - g) / delta + 4
    hue *= 60
    if hue < 12 or hue >= 340:
        return "red"
    if hue < 55:
        return "orange"
    if hue < 170:
        return "green"
    if hue < 255:
        return "blue"
    return "purple"


def _extract_char_colors(pdf_bytes: bytes, page_index: int) -> List[Tuple[float, float, Tuple[float, float, float]]]:
    """Read per-character fill colors via pypdfium2."""
    out: List[Tuple[float, float, Tuple[float, float, float]]] = []
    doc = pypdfium2.PdfDocument(pdf_bytes)
    try:
        page = doc[page_index]
        height = page.get_height()
        text_page = page.get_textpage()
        r, g, b, a = (ctypes.c_uint() for _ in range(4))
        for idx in range(text_page.count_chars()):
            if not pdfium_c.FPDFText_GetFillColor(
                text_page.raw, idx, ctypes.byref(r), ctypes.byref(g), ctypes.byref(b), ctypes.byref(a)
            ):
                continue
            left, bottom, right, top = text_page.get_charbox(idx)
            if right - left < 0.2 or top - bottom < 0.2:
                continue
            out.append(
                (
                    (left + right) / 2,
                    height - (top + bottom) / 2,
                    (r.value / 255, g.value / 255, b.value / 255),
                )
            )
    finally:
        doc.close()
    return out


def _assign_word_colors(words: List[Dict[str, Any]], char_colors: List[Tuple[float, float, Tuple[float, float, float]]]) -> None:
    for w in words:
        hits = Counter(
            color_name(c)
            for x, y, c in char_colors
            if w["x0"] <= x <= w["x1"] and w["top"] - 1 <= y <= w["bottom"] + 1
        )
        w["color"] = hits.most_common(1)[0][0] if hits else color_name(w.get("non_stroking_color"))


def classify_event(title: str, color: str) -> str:
    """Classify an event into a semantic category (EN + DE + IT)."""
    low = title.lower()
    if re.search(r"\bu\s?-?\d{2}\b|\bprimavera\b|\bunder\s*23\b", low) or color == "purple":
        return "u23"
    if re.search(
        r"essen\b|brunch|frühstück|fruehstueck|breakfast|lunch|dinner|meal|snack|kaffee|coffee|"
        r"pranzo|cena|colazione|spuntino|merenda|pasto",
        low,
    ):
        return "meal"
    if re.search(
        r"abfahrt|abflug|rückfahrt|rückflug|ankunft|anreise|abreise|hotel|reise|"
        r"depart|departure|arrival|flight|travel|bus\b|"
        r"partenza|viaggio|volo|rientro|ritorno|arrivo|trasferta|ritiro|pullman",
        low,
    ):
        return "travel"
    if re.search(
        r"individuell|individual|individuale|behandlung|treatment|trattamento|terapia|"
        r"physio|fisioterapia|fisio|reha|rehab|riabilitazione|massage|massaggio",
        low,
    ):
        return "individual"
    # Match check BEFORE generic training so "Testspiel" / "Friendly" / "Amichevole" is never misclassified
    if re.search(
        r"\((?:h|a|home|away|c|t|casa|trasferta)\)|testspiel|friendly|amichevole|"
        r"match|game|partita|gara|kick-?off|calcio\s+d'inizio|anstoß|anstoss|\bvs\.?\b",
        low,
    ):
        return "match"
    if re.search(
        r"training|practice|pitch|gym|strength|conditioning|kraft|athletik|einheit|session|"
        r"regeneration|recovery|auslaufen|laufen|running|spinning|abschlusstraining|"
        r"allenamento|palestra|forza|atletica|seduta|recupero|scarico|corsa|rifinitura",
        low,
    ):
        return "training"
    if (
        re.search(
            r"besprechung|meeting|video|briefing|aktivierung|activation|treff|meet|analyse|analysis|sitzung|ansprache|"
            r"riunione|attivazione|ritrovo|analisi|convocazione",
            low,
        )
        and "mitglieder" not in low
    ):
        return "team"
    if (
        re.search(
            r"pressekonferenz|press|conferenza\s+stampa|stampa|signier|autogramm|signing|autografi|"
            r"mitglieder|assembly|assemblea|foto|photo|medien|media|interview|intervista|"
            r"sponsor|kartenkauf|kartenverkauf|ticketing|biglietteria|termin|event|evento",
            low,
        )
        or color == "orange"
    ):
        return "club"
    if re.search(r"\bfrei\b|\bday\s*off\b|\boff\b|\brest\s*day\b|\blibero\b|\briposo\b|\bgiorno\s+libero\b", low):
        return "off"
    if color == "blue":
        return "individual"
    if color == "red":
        if re.search(r"\bfc\b|\bsv\b|\bvfl\b|\btsv\b|\bsc\b|\bfsv\b|\bspvgg\b|\bksc\b|\bhsv\b|\butd\b|\bcity\b|\bac\b|\bas\b|\bus\b|\bss\b|:", low):
            return "match"
        return "travel"
    return "team"


def _center_x(word: Dict[str, Any]) -> float:
    return (word["x0"] + word["x1"]) / 2


def _find_columns(words: List[Dict[str, Any]]) -> Optional[List[Dict[str, Any]]]:
    """Locate 5-7 weekday column headers aligned on the same horizontal band."""
    by_day: Dict[int, List[Dict[str, Any]]] = defaultdict(list)
    for w in words:
        token = clean_text(w["text"]).rstrip(":,.").lower()
        if token in WEEKDAY_ALIASES:
            by_day[WEEKDAY_ALIASES[token]].append(w)

    if len(by_day) < 5:
        return None

    best_row: Optional[Dict[int, Dict[str, Any]]] = None
    candidates = [w for lst in by_day.values() for w in lst]
    for cand in candidates:
        row: Dict[int, Dict[str, Any]] = {}
        for day_idx, lst in by_day.items():
            for w in lst:
                if abs(w["top"] - cand["top"]) <= 8:
                    row.setdefault(day_idx, w)
        if best_row is None or len(row) > len(best_row):
            best_row = row

    if not best_row or len(best_row) < 5:
        return None

    ordered = sorted(best_row.items(), key=lambda kv: _center_x(kv[1]))
    if [d for d, _ in ordered] != sorted(d for d, _ in ordered):
        return None

    centers = [_center_x(w) for _, w in ordered]
    min_gap = min(b - a for a, b in zip(centers, centers[1:]))
    cols: List[Dict[str, Any]] = []
    for i, (day_idx, w) in enumerate(ordered):
        left = (centers[i - 1] + centers[i]) / 2 if i > 0 else centers[i] - min_gap / 2
        right = (centers[i] + centers[i + 1]) / 2 if i + 1 < len(centers) else centers[i] + min_gap / 2
        cols.append(
            {
                "day": day_idx,
                "left": left,
                "right": right,
                "head_bottom": w["bottom"],
                "head_top": w["top"],
            }
        )
    return cols


def _group_lines(words: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    lines: List[Dict[str, Any]] = []
    for w in sorted(words, key=lambda item: ((item["top"] + item["bottom"]) / 2, item["x0"])):
        y = (w["top"] + w["bottom"]) / 2
        if lines and abs(lines[-1]["y"] - y) <= 3.5:
            lines[-1]["words"].append(w)
        else:
            lines.append({"y": y, "words": [w]})

    for line in lines:
        line["words"].sort(key=lambda item: item["x0"])
        line["text"] = clean_text(" ".join(w["text"] for w in line["words"]))
        line["color"] = Counter(w["color"] for w in line["words"]).most_common(1)[0][0]
        line["size"] = max(w["size"] for w in line["words"])
    return [line for line in lines if line["text"]]


def _find_halfday_divider(page: Any, top: float, bottom: float, width: float) -> Optional[float]:
    sums: Dict[int, float] = defaultdict(float)
    for edge in page.edges:
        if edge.get("orientation") != "h":
            continue
        y = edge["top"]
        if top + 25 < y < bottom - 25:
            sums[round(y / 2)] += min(edge["x1"], 2000) - edge["x0"]
    if not sums:
        return None
    combined = {k: sums[k] + sums.get(k + 1, 0.0) for k in sums}
    best_k = max(combined, key=combined.get)  # type: ignore[arg-type]
    return (best_k + 0.5) * 2 if combined[best_k] >= width * 0.75 else None


def _fmt_hhmm(h_str: str, m_str: Optional[str], ampm: Optional[str] = None) -> str:
    h = int(h_str)
    m = int(m_str or 0)
    if ampm:
        ap = ampm.lower()
        if ap == "pm" and h < 12:
            h += 12
        elif ap == "am" and h == 12:
            h = 0
    if h == 24:
        h = 0
    return f"{h:02d}:{m:02d}"


def _parse_time_line(line: str) -> Optional[Tuple[str, Optional[str], str]]:
    m = TIME_LINE_RE.match(line)
    if not m:
        return None
    h1, m1, ap1 = m.group(2), m.group(3), m.group(4)
    h2, m2, ap2 = m.group(5), m.group(6), m.group(7)
    prefix = (m.group("prefix") or "").lower()
    has_marker = bool("uhr" in line.lower() or ap1 or ap2 or prefix in ("ore", "alle", "dalle"))
    if not has_marker and m1 is None:
        return None
    if re.match(r"^\d{1,2}[./]\d{1,2}[./]", line):
        return None
    rest = (m.group("rest") or "").strip(" -–:")
    start = _fmt_hhmm(h1, m1, ap1)
    end = _fmt_hhmm(h2, m2, ap2) if h2 else None
    return start, end, rest


def _parse_column(
    lines: List[Dict[str, Any]],
    divider_y: Optional[float],
    warnings: List[str],
    day_name: str,
) -> List[Dict[str, Any]]:
    events: List[Dict[str, Any]] = []
    current: Optional[Dict[str, Any]] = None
    prev_line: Optional[Dict[str, Any]] = None

    def flush() -> None:
        nonlocal current
        if current is None:
            return
        if not current["lines"]:
            warnings.append(f"{day_name}: Time {current['start']} has no event label.")
            current["lines"] = [("Session", "black")]

        title, color = current["lines"][0]
        rest = current["lines"][1:]
        if current["start"] is None:
            title = " ".join(item[0] for item in current["lines"])
            rest = []
        else:
            while rest and re.match(r"^\([^)]{1,12}\)$", rest[0][0]):
                title += " " + rest[0][0]
                rest = rest[1:]

        notes_list = [item[0] for item in rest]
        meet_time: Optional[str] = None
        for note in notes_list:
            mm = MEET_RE.search(note)
            if mm:
                meet_time = _fmt_hhmm(mm.group(1), mm.group(2), mm.group(3))

        events.append(
            {
                "start": current["start"],
                "end": current["end"],
                "meet": meet_time,
                "title": title.strip(),
                "notes": " · ".join(notes_list),
                "color": color,
                "half_day": current["half_day"],
                "category": classify_event(title, color),
            }
        )
        current = None

    for line in lines:
        gap = (line["y"] - prev_line["y"]) if prev_line else 0.0
        paragraph_break = gap > 1.75 * line["size"]
        half_day = None if divider_y is None else ("morning" if line["y"] < divider_y else "afternoon")
        parsed_time = _parse_time_line(line["text"])

        if parsed_time:
            flush()
            current = {
                "start": parsed_time[0],
                "end": parsed_time[1],
                "lines": [],
                "half_day": half_day,
            }
            if parsed_time[2]:
                current["lines"].append((parsed_time[2], line["color"]))
        else:
            start_new = current is None or (half_day != current["half_day"])
            if not start_new and paragraph_break and current["lines"]:  # type: ignore[index]
                start_new = True
            if (
                not start_new
                and current["start"] is None  # type: ignore[index]
                and current["lines"]  # type: ignore[index]
                and current["lines"][-1][1] != line["color"]  # type: ignore[index]
            ):
                start_new = True
            if start_new:
                flush()
                current = {"start": None, "end": None, "lines": [], "half_day": half_day}
            current["lines"].append((line["text"], line["color"]))  # type: ignore[index]
        prev_line = line

    flush()

    for ev in events:
        for field_val in (ev["title"], ev["notes"]):
            if has_suspicious_glyphs(field_val):
                warnings.append(f'{day_name}: Please check "{field_val}" for possible font-encoding glitches.')
    return events


def _parse_date_token(text: str) -> Optional[date]:
    m = DATE_RE.search(text)
    if not m:
        return None
    d, mo, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
    if y < 100:
        y += 2000
    try:
        return date(y, mo, d)
    except ValueError:
        return None


def _parse_page(page: Any, pdf_bytes: bytes, page_number: int) -> Optional[Dict[str, Any]]:
    words = page.extract_words(extra_attrs=["size", "non_stroking_color"], x_tolerance=1.5, y_tolerance=3)
    cols = _find_columns(words)
    if not cols:
        return None

    try:
        char_colors = _extract_char_colors(pdf_bytes, page_number)
    except Exception:
        log.exception("Unable to read character fill colors via pypdfium2")
        char_colors = []
    _assign_word_colors(words, char_colors)

    warnings: List[str] = []
    head_top = min(c["head_top"] for c in cols)
    head_bottom = max(c["head_bottom"] for c in cols)

    header_text = clean_text(
        " ".join(
            w["text"]
            for w in sorted(
                (w for w in words if w["bottom"] <= head_top + 4),
                key=lambda w: (round(w["top"] / 4), w["x0"]),
            )
        )
    )
    kw_match = WEEK_RE.search(header_text)
    season_match = SEASON_RE.search(header_text)
    header_dates = [d for d in (_parse_date_token(m.group(0)) for m in DATE_RE.finditer(header_text)) if d]

    for col in cols:
        in_head = [
            w
            for w in words
            if col["left"] <= _center_x(w) < col["right"] and head_top - 2 <= w["top"] <= head_bottom + 30
        ]
        col["date"] = None
        col["date_bottom"] = head_bottom
        for w in in_head:
            dt = _parse_date_token(w["text"])
            if dt:
                col["date"] = dt
                col["date_bottom"] = w["bottom"]
                break

    votes = Counter(col["date"] - timedelta(days=col["day"]) for col in cols if col["date"])
    if header_dates:
        votes[header_dates[0] - timedelta(days=header_dates[0].weekday())] += 1
    mondays = [(dt, cnt) for dt, cnt in votes.most_common() if dt.weekday() == 0]
    if not mondays:
        raise PlanParseError("No valid week date was found in the PDF header or weekday columns.")

    monday = mondays[0][0]
    for col in cols:
        expected = monday + timedelta(days=col["day"])
        if col["date"] and col["date"] != expected:
            warnings.append(
                f"{WEEKDAYS_EN[col['day']]} shows {col['date'].strftime('%d.%m.%Y')} in the PDF; "
                f"aligned to {expected.strftime('%d.%m.%Y')}."
            )
        col["date"] = expected

    if kw_match and int(kw_match.group(1)) != monday.isocalendar()[1]:
        warnings.append(
            f"Header says CW {int(kw_match.group(1))}, while the dates belong to CW {monday.isocalendar()[1]}."
        )

    missing_days = [WEEKDAYS_EN[i] for i in range(7) if i not in {c["day"] for c in cols}]
    if missing_days:
        warnings.append("Missing weekday columns: " + ", ".join(missing_days) + ".")

    body_top = max(c["date_bottom"] for c in cols)
    body_words = [w for w in words if w["top"] >= body_top - 2]
    body_bottom = max([e["bottom"] for e in page.edges if e["bottom"] > body_top] or [page.height])
    table_width = cols[-1]["right"] - cols[0]["left"]
    divider_y = _find_halfday_divider(page, body_top, body_bottom, table_width)

    all_events: List[Dict[str, Any]] = []
    for col in cols:
        col_words = [w for w in body_words if col["left"] <= _center_x(w) < col["right"]]
        lines = _group_lines(col_words)
        day_events = _parse_column(lines, divider_y, warnings, WEEKDAYS_EN[col["day"]])
        for ev in day_events:
            ev["date"] = col["date"].isoformat()
        all_events.extend(day_events)

    unassigned = [
        w["text"]
        for w in body_words
        if not any(col["left"] <= _center_x(w) < col["right"] for col in cols)
    ]
    if unassigned:
        warnings.append('Unassigned text outside columns: "' + clean_text(" ".join(unassigned))[:120] + '"')

    if not all_events:
        raise PlanParseError("Found the Monday–Sunday table, but no events inside it.")

    return {
        "monday": monday.isoformat(),
        "iso_week": monday.isocalendar()[1],
        "iso_year": monday.isocalendar()[0],
        "season": season_match.group(1).replace(" ", "") if season_match else None,
        "events": all_events,
        "warnings": warnings,
    }


def parse_plan_pdf(pdf_bytes: bytes) -> Dict[str, Any]:
    """Parse a weekly club training plan PDF into normalized events and warnings."""
    if not pdf_bytes[:1024].lstrip().startswith(b"%PDF"):
        raise PlanParseError("This is not a PDF file. Please upload the original PDF (not a photo or screenshot).")

    try:
        pdf = pdfplumber.open(io.BytesIO(pdf_bytes))
    except Exception as exc:
        raise PlanParseError("Could not open the PDF file. Is it damaged or password-protected?") from exc

    with pdf:
        try:
            for idx, page in enumerate(pdf.pages[:MAX_PAGES]):
                parsed = _parse_page(page, pdf_bytes, idx)
                if parsed:
                    return parsed
            has_text = any((p.extract_text() or "").strip() for p in pdf.pages[:MAX_PAGES])
        except PlanParseError:
            raise
        except Exception as exc:
            raise PlanParseError("Could not read the PDF structure. Is it damaged or encrypted?") from exc

    if not has_text:
        raise PlanParseError(
            "This PDF contains only scanned images without selectable text. Please upload the original vector PDF."
        )
    raise PlanParseError("Could not find a weekly table with Monday–Sunday columns in this PDF.")
