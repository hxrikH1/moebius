"""Pure scheduling & block-grouping engine — Single Source of Truth.

Eliminates trainingswoche's duplicated Python/JS block-grouping rules:
both Web Push notifications (`scheduler.py`) and UI cards (`/api/state`)
consume `build_cards()` from this module.
"""

from __future__ import annotations

import re
from datetime import date, timedelta
from typing import Any, Dict, List, Optional, Tuple

CATEGORIES = {
    "training",
    "team",
    "meal",
    "travel",
    "club",
    "u23",
    "match",
    "individual",
    "off",
    "personal",
}

DEFAULT_DURATIONS: Dict[str, int] = {
    "training": 90,
    "team": 45,
    "meal": 45,
    "travel": 240,
    "club": 60,
    "u23": 120,
    "match": 120,
    "individual": 60,
    "off": 60,
    "personal": 60,
}

# Dominant category rank when naming/coloring a merged block card
CATEGORY_RANK: Dict[str, int] = {
    "match": 9,
    "training": 8,
    "individual": 7,
    "personal": 6,
    "club": 5,
    "u23": 4,
    "travel": 3,
    "team": 2,
    "meal": 1,
    "off": 0,
}

BLOCK_GAP_MINUTES = 30

_AWAY_RE = re.compile(r"\((?:a|away|t|trasferta)\)|\baway\b|\bauswärts\b|\btrasferta\b", re.I)
_HOME_RE = re.compile(r"\((?:h|home|c|casa)\)|\bhome\b|\bheim\b|\bcasa\b", re.I)
_DEPART_RE = re.compile(r"abfahrt|abflug|anreise|depart|departure|flight|bus\b|partenza|volo|trasferta", re.I)


def to_minutes(hhmm: str) -> int:
    h, m = hhmm.split(":")
    return int(h) * 60 + int(m)


def to_hhmm(minutes: int) -> str:
    clamped = max(0, min(int(minutes), 24 * 60 - 1))
    return f"{clamped // 60:02d}:{clamped % 60:02d}"


def format_duration(minutes: int) -> str:
    hours, rem = divmod(max(0, int(minutes)), 60)
    if not hours:
        return f"{rem} min"
    return f"{hours}h {rem}m" if rem else f"{hours}h"


def default_duration(category: str, title: str, training_duration: int = 90) -> int:
    low = (title or "").lower()
    if category == "training":
        return training_duration
    if category == "team" and not re.search(r"besprechung|meeting|video|briefing|analysis|analyse|riunione|analisi", low):
        return 30
    if category == "meal" and re.search(r"brunch", low):
        return 60
    if category == "club" and re.search(r"versammlung|assembly|assemblea", low):
        return 120
    if category == "club" and re.search(r"pressekonferenz|press|conferenza\s+stampa", low):
        return 45
    return DEFAULT_DURATIONS.get(category, 60)


def fill_end_times(events: List[Dict[str, Any]], training_duration: int = 90) -> List[Dict[str, Any]]:
    """Fill missing end times: run until next event on the same day, capped at standard duration."""
    by_day: Dict[str, List[Dict[str, Any]]] = {}
    for ev in events:
        by_day.setdefault(ev["date"], []).append(ev)

    for day_events in by_day.values():
        timed = sorted((e for e in day_events if e.get("start")), key=lambda e: to_minutes(e["start"]))
        for idx, ev in enumerate(timed):
            if ev.get("end"):
                ev.setdefault("end_estimated", False)
                continue
            start_m = to_minutes(ev["start"])
            end_m = start_m + default_duration(ev.get("category", "team"), ev.get("title", ""), training_duration)
            later = [to_minutes(nxt["start"]) for nxt in timed[idx + 1:] if to_minutes(nxt["start"]) > start_m]
            if later:
                end_m = min(end_m, later[0])
            ev["end"] = to_hhmm(end_m)
            ev["end_estimated"] = True
    return events


def effective_start(ev: Dict[str, Any]) -> int:
    """Binding start minute (includes an earlier meet-up time if present)."""
    s = to_minutes(ev["start"])
    if ev.get("meet"):
        s = min(s, to_minutes(ev["meet"]))
    return s


def effective_end(ev: Dict[str, Any]) -> int:
    s = to_minutes(ev["start"])
    e = to_minutes(ev["end"]) if ev.get("end") else s + 60
    return e if e > s else 24 * 60


def visible_events(events: List[Dict[str, Any]], date_str: Optional[str] = None) -> List[Dict[str, Any]]:
    return sorted(
        (
            e
            for e in events
            if e.get("start") and not e.get("hidden") and (date_str is None or e["date"] == date_str)
        ),
        key=lambda e: (effective_start(e), effective_end(e)),
    )


def is_away_match(ev: Dict[str, Any]) -> bool:
    return ev.get("category") == "match" and bool(_AWAY_RE.search(ev.get("title", "")))


def match_venue_badge(ev: Dict[str, Any]) -> str:
    if ev.get("category") != "match":
        return ""
    title = ev.get("title", "")
    if _AWAY_RE.search(title):
        return "Away"
    if _HOME_RE.search(title):
        return "Home"
    return ""


def clean_display_title(ev: Dict[str, Any]) -> str:
    title = ev.get("title", "")
    if ev.get("category") == "match":
        return re.sub(r"\s*\((?:a|h|away|home|t|c|trasferta|casa)\)\s*$", "", title, flags=re.I).strip()
    return title


def dominant_event(items: List[Dict[str, Any]]) -> Dict[str, Any]:
    best = items[0]
    for item in items[1:]:
        if CATEGORY_RANK.get(item.get("category", ""), 0) > CATEGORY_RANK.get(best.get("category", ""), 0):
            best = item
    return best


def build_cards(
    events: List[Dict[str, Any]],
    date_str: str,
    min_free_minutes: int = 45,
) -> List[Dict[str, Any]]:
    """Group a day's visible events into expandable UI/notification cards.

    Rules:
    - Consecutive club events with gap <= min(30, min_free_minutes - 1) belong to one block.
    - Travel starts a new block (except on match day before final whistle).
    - On match day, all club events up to final whistle merge into a single match-day card.
    - Personal (`personal`) and `u23` events always stand on their own.
    """
    day_items = visible_events(events, date_str)
    whistle = max([effective_end(e) for e in day_items if e.get("category") == "match"] or [0])
    max_gap = min(BLOCK_GAP_MINUTES, max(0, min_free_minutes - 1))

    raw_groups: List[List[Any]] = []
    last_club_group: Optional[List[Any]] = None

    for ev in day_items:
        start_m = effective_start(ev)
        end_m = effective_end(ev)
        solo = ev.get("category") in ("personal", "u23") or ev.get("source") == "personal"

        if (
            not solo
            and last_club_group is not None
            and (start_m < whistle or (start_m - last_club_group[1] <= max_gap and ev.get("category") != "travel"))
        ):
            last_club_group[2].append(ev)
            last_club_group[1] = max(last_club_group[1], end_m)
            continue

        group = [start_m, end_m, [ev]]
        raw_groups.append(group)
        if not solo:
            last_club_group = group

    cards: List[Dict[str, Any]] = []
    for start_m, end_m, items in raw_groups:
        lead = dominant_event(items)
        cards.append(
            {
                "id": items[0].get("id") or f"{date_str}-{start_m}",
                "date": date_str,
                "start": to_hhmm(start_m),
                "end": to_hhmm(end_m),
                "start_min": start_m,
                "end_min": end_m,
                "duration_min": max(0, end_m - start_m),
                "category": lead.get("category", "team"),
                "source": lead.get("source", "plan"),
                "title": lead.get("title", ""),
                "display_title": clean_display_title(lead),
                "venue": match_venue_badge(lead),
                "count": len(items),
                "items": items,
            }
        )
    return cards


def occupied_blocks(
    events: List[Dict[str, Any]],
    date_str: str,
    merge_gap: int = BLOCK_GAP_MINUTES,
) -> List[Tuple[int, int, List[Dict[str, Any]]]]:
    """Compute occupied intervals [(start_min, end_min, [events])] for free-time calculation."""
    day_items = visible_events(events, date_str)
    matches = [e for e in day_items if e.get("category") == "match"]
    pre_match_club: List[Dict[str, Any]] = []
    if matches:
        match_end = max(effective_end(m) for m in matches)
        pre_match_club = [
            e for e in day_items if e.get("source") != "personal" and effective_start(e) < match_end
        ]

    parts: List[List[Any]] = []
    if pre_match_club:
        parts.append(
            [
                min(effective_start(e) for e in pre_match_club),
                max(effective_end(e) for e in pre_match_club),
                list(pre_match_club),
            ]
        )
    for ev in day_items:
        if ev in pre_match_club:
            continue
        parts.append([effective_start(ev), effective_end(ev), [ev]])

    parts.sort(key=lambda b: (b[0], b[1]))
    merged: List[List[Any]] = []
    for s, e, content in parts:
        if merged and s - merged[-1][1] < merge_gap:
            merged[-1][1] = max(merged[-1][1], e)
            merged[-1][2].extend(content)
        else:
            merged.append([s, e, list(content)])
    for block in merged:
        block[2].sort(key=lambda x: (effective_start(x), effective_end(x)))
    return [(b[0], b[1], b[2]) for b in merged]


def free_windows(
    events: List[Dict[str, Any]],
    date_str: str,
    day_start: str = "08:00",
    day_end: str = "22:00",
    min_free: int = 45,
    after_min: Optional[int] = None,
) -> List[Dict[str, Any]]:
    """Compute free recovery windows for a given date."""
    low = to_minutes(day_start)
    high = to_minutes(day_end)
    if after_min is not None:
        low = max(low, ((after_min + 4) // 5) * 5)

    gaps: List[Tuple[int, int]] = []
    cursor = low
    for s, e, _ in occupied_blocks(events, date_str, merge_gap=1):
        if s - cursor >= min_free and cursor < high:
            gaps.append((cursor, min(s, high)))
        cursor = max(cursor, e)
    if high - cursor >= min_free:
        gaps.append((cursor, high))

    day_timed = visible_events(events, date_str)
    away_ends = [effective_end(e) for e in day_timed if is_away_match(e)]
    departures = [
        effective_start(e)
        for e in day_timed
        if e.get("category") == "travel" and _DEPART_RE.search(e.get("title", ""))
    ]
    untimed = [
        e
        for e in events
        if e["date"] == date_str
        and not e.get("start")
        and not e.get("hidden")
        and e.get("category") != "off"
    ]

    result: List[Dict[str, Any]] = []
    for s, e in gaps:
        if e - s < min_free:
            continue
        note = ""
        if any(s >= x for x in away_ends):
            note = "Return travel not in plan"
        elif any(s >= x for x in departures):
            note = "Away trip"

        pending_names: List[str] = []
        for u in untimed:
            fits = {"morning": s < 13 * 60, "afternoon": e > 12 * 60}.get(u.get("half_day"), True)
            if fits and u["title"] not in pending_names:
                pending_names.append(u["title"])
        if pending_names:
            prefix = f"{note} · " if note else ""
            note = prefix + "Unscheduled: " + ", ".join(pending_names[:2])

        result.append(
            {
                "start": to_hhmm(s),
                "end": to_hhmm(e),
                "minutes": e - s,
                "note": note,
            }
        )
    return result


def club_free_from(events: List[Dict[str, Any]], date_str: str) -> Optional[str]:
    """Time from which no more club obligations exist on a day (ignores personal entries)."""
    club_timed = [
        e for e in visible_events(events, date_str)
        if e.get("source") != "personal" and e.get("category") != "personal"
    ]
    if not club_timed:
        return "all day"
    last_end = max(effective_end(e) for e in club_timed)
    if last_end >= 22 * 60:
        return None
    return to_hhmm(last_end)


def week_summary(
    events: List[Dict[str, Any]],
    monday_iso: str,
    day_start: str = "08:00",
    day_end: str = "22:00",
    min_free: int = 45,
) -> Dict[str, Any]:
    """Aggregate weekly club load, personal hours, and free recovery windows."""
    mo = date.fromisoformat(monday_iso)
    club_min = 0
    personal_min = 0
    free_min = 0
    sessions = 0
    free_from_map: Dict[str, Optional[str]] = {}

    for offset in range(7):
        day_iso = (mo + timedelta(days=offset)).isoformat()
        day_vis = visible_events(events, day_iso)
        for ev in day_vis:
            dur = max(0, effective_end(ev) - effective_start(ev))
            if ev.get("source") == "personal" or ev.get("category") == "personal":
                personal_min += dur
            elif ev.get("category") != "off":
                club_min += dur
                if ev.get("category") in ("training", "match", "individual", "u23"):
                    sessions += 1
        for fw in free_windows(events, day_iso, day_start, day_end, min_free):
            free_min += fw["minutes"]
        free_from_map[day_iso] = club_free_from(events, day_iso)

    return {
        "monday": monday_iso,
        "club_minutes": club_min,
        "personal_minutes": personal_min,
        "free_minutes": free_min,
        "sessions_count": sessions,
        "free_from": free_from_map,
    }


def find_conflicts(
    events: List[Dict[str, Any]],
    date_str: str,
    start: str,
    end: str,
    exclude_id: Optional[str] = None,
) -> List[Dict[str, Any]]:
    s = to_minutes(start)
    e = to_minutes(end)
    if e <= s:
        e = 24 * 60
    return [
        ev
        for ev in visible_events(events, date_str)
        if ev.get("id") != exclude_id and effective_start(ev) < e and effective_end(ev) > s
    ]


def find_slot(
    events: List[Dict[str, Any]],
    date_str: str,
    duration_min: int,
    after_min: Optional[int] = None,
    day_start: str = "08:00",
    day_end: str = "22:00",
) -> Optional[Tuple[str, str]]:
    """Find the earliest free slot of at least `duration_min` minutes."""
    for fw in free_windows(
        events,
        date_str,
        day_start=day_start,
        day_end=day_end,
        min_free=duration_min,
        after_min=after_min,
    ):
        s_min = to_minutes(fw["start"])
        return fw["start"], to_hhmm(s_min + duration_min)
    return None
