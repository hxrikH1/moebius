"""RFC 5545 iCalendar (.ics) exporter for Apple Calendar, Google Calendar, and Outlook."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List


def _esc(value: str) -> str:
    return (
        (value or "")
        .replace("\\", "\\\\")
        .replace(";", "\\;")
        .replace(",", "\\,")
        .replace("\r\n", "\\n")
        .replace("\n", "\\n")
    )


def _fold(line: str) -> str:
    """Fold lines at 73 UTF-8 characters per RFC 5545."""
    if len(line.encode("utf-8")) <= 73:
        return line
    chunks: List[str] = []
    cur = ""
    for ch in line:
        if len((cur + ch).encode("utf-8")) > 72:
            chunks.append(cur)
            cur = " " + ch
        else:
            cur += ch
    if cur:
        chunks.append(cur)
    return "\r\n".join(chunks)


def export_ics(
    events: List[Dict[str, Any]],
    calendar_name: str = "möbius Schedule",
    tzid: str = "Europe/Berlin",
    alarm_minutes: Optional[int] = None,
) -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//moebius//Athlete Weekly Schedule Loop//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        _fold(f"X-WR-CALNAME:{_esc(calendar_name)}"),
        f"X-WR-TIMEZONE:{tzid}",
    ]

    for ev in events:
        if ev.get("hidden"):
            continue
        uid = f"{ev.get('id') or 'ev'}@moebius.local"
        day_compact = ev["date"].replace("-", "")
        lines.append("BEGIN:VEVENT")
        lines.append(f"UID:{uid}")
        lines.append(f"DTSTAMP:{stamp}")

        if ev.get("start"):
            start_hhmm = (ev.get("meet") or ev["start"]).replace(":", "")
            end_hhmm = (ev.get("end") or ev["start"]).replace(":", "")
            lines.append(f"DTSTART;TZID={tzid}:{day_compact}T{start_hhmm}00")
            lines.append(f"DTEND;TZID={tzid}:{day_compact}T{end_hhmm}00")
        else:
            lines.append(f"DTSTART;VALUE=DATE:{day_compact}")

        lines.append(_fold(f"SUMMARY:{_esc(ev['title'])}"))
        desc_parts = []
        if ev.get("meet") and ev.get("start") and ev["meet"] != ev["start"]:
            desc_parts.append(f"Meet: {ev['meet']} | Start: {ev['start']}")
        if ev.get("notes"):
            desc_parts.append(ev["notes"])
        if desc_parts:
            lines.append(_fold(f"DESCRIPTION:{_esc(' — '.join(desc_parts))}"))
        lines.append(f"CATEGORIES:{_esc(ev.get('category', 'plan').upper())}")
        if alarm_minutes and ev.get("start"):
            lines.extend(
                [
                    "BEGIN:VALARM",
                    f"TRIGGER:-PT{int(alarm_minutes)}M",
                    "ACTION:DISPLAY",
                    _fold(f"DESCRIPTION:{_esc(ev['title'])}"),
                    "END:VALARM",
                ]
            )
        lines.append("END:VEVENT")

    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"
