"""100% Local trilingual (EN + DE + IT) background reminder & digest scheduler."""

from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple

from . import config, db
from . import schedule as s

try:
    from zoneinfo import ZoneInfo

    _TZ = ZoneInfo(config.TIMEZONE)
except Exception:  # pragma: no cover
    _TZ = None

log = logging.getLogger("moebius.scheduler")
CATCHUP_MINUTES = 120

WEEKDAYS_BY_LANG = {
    "en": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    "de": ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"],
    "it": ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"],
}

_SCHED_STRINGS = {
    "en": {
        "more": "+{n} more",
        "meet": " meet · start {s}",
        "next": " · next ",
        "tomorrow": "Tomorrow, {wd}",
        "from": ": from {t}",
        "unsched": "unscheduled: ",
        "todos": "{n} to-do{s} open",
        "in_min": "In {m} min: {title}",
        "up_title": "New weekly plan ready?",
        "up_body": "No club plan uploaded yet for CW {cw}.",
    },
    "de": {
        "more": "+{n} weitere",
        "meet": " Treff · Beginn {s}",
        "next": " · danach ",
        "tomorrow": "Morgen, {wd}",
        "from": ": ab {t}",
        "unsched": "ohne Uhrzeit: ",
        "todos": "{n} To-do{s} offen",
        "in_min": "In {m} min: {title}",
        "up_title": "Neuer Wochenplan?",
        "up_body": "Für KW {cw} ist noch kein Plan hochgeladen.",
    },
    "it": {
        "more": "+{n} altri",
        "meet": " ritrovo · inizio {s}",
        "next": " · poi ",
        "tomorrow": "Domani, {wd}",
        "from": ": dalle {t}",
        "unsched": "senza orario: ",
        "todos": "{n} promemoria apert{s_it}",
        "in_min": "Tra {m} min: {title}",
        "up_title": "Nuovo piano settimanale?",
        "up_body": "Nessun piano caricato per la settimana {cw}.",
    },
}


def _lang_of(settings: Optional[Dict[str, Any]]) -> str:
    lang = str((settings or {}).get("language") or "en").lower()
    return lang if lang in ("en", "de", "it") else "en"


def now_local() -> datetime:
    if _TZ is not None:
        return datetime.now(_TZ).replace(tzinfo=None)
    return datetime.now()


def _format_list(events: List[Dict[str, Any]], limit: int = 3, lang: str = "en") -> str:
    parts = [f"{s.to_hhmm(s.effective_start(e))} {e['title']}" for e in events[:limit]]
    if len(events) > limit:
        parts.append(_SCHED_STRINGS[lang]["more"].format(n=len(events) - limit))
    return " · ".join(parts)


def upcoming_reminders(
    events: List[Dict[str, Any]],
    date_str: str,
    settings: Dict[str, Any],
) -> List[Tuple[int, int, str, str, str]]:
    """Return [(start_min, lead_min, title, body, dedup_key)] for a day's cards."""
    lang = _lang_of(settings)
    tr = _SCHED_STRINGS[lang]
    reminders: List[Tuple[int, int, str, str, str]] = []
    for card in s.build_cards(events, date_str, settings["min_free_minutes"]):
        items = card["items"]
        first = True
        for idx, ev in enumerate(items):
            is_personal = ev.get("source") == "personal" or ev.get("category") == "personal"
            later = items[idx + 1 :]
            should_notify = (
                is_personal
                or settings["push_each"]
                or (settings["push_block"] and (first or ev.get("category") == "match"))
            )
            first = False
            if not should_notify:
                continue
            lead = settings["lead_personal"] if is_personal else settings["lead_club"]
            start_m = s.effective_start(ev)
            body = s.to_hhmm(start_m)
            if ev.get("meet") and s.effective_start(ev) != s.to_minutes(ev["start"]):
                body += tr["meet"].format(s=ev["start"])
            if later and not settings["push_each"]:
                body += tr["next"] + _format_list(later, lang=lang)
            key = f"ev|{date_str}|{s.to_hhmm(start_m)}|{ev['title']}"
            reminders.append((start_m, lead, ev["title"], body, key))
    return reminders


def evening_preview_text(
    events: List[Dict[str, Any]],
    todos: List[Dict[str, Any]],
    tomorrow_str: str,
    lang: str = "en",
) -> Tuple[str, str]:
    tr = _SCHED_STRINGS[lang]
    days = WEEKDAYS_BY_LANG[lang]
    dt = datetime.fromisoformat(tomorrow_str)
    timed = s.visible_events(events, tomorrow_str)
    untimed = [
        e for e in events if e["date"] == tomorrow_str and not e.get("start") and not e.get("hidden")
    ]
    title = tr["tomorrow"].format(wd=days[dt.weekday()])
    if timed:
        title += tr["from"].format(t=s.to_hhmm(s.effective_start(timed[0])))

    parts: List[str] = []
    if timed:
        non_meals = [e for e in timed if e.get("category") != "meal"]
        parts.append(_format_list(non_meals or timed, limit=4, lang=lang))
    if untimed:
        parts.append(tr["unsched"] + ", ".join(e["title"] for e in untimed[:2]))
    open_todos = [
        t for t in todos if not t["done"] and (not t.get("date") or t["date"] <= tomorrow_str)
    ]
    if open_todos:
        n = len(open_todos)
        parts.append(tr["todos"].format(n=n, s="" if n == 1 else "s", s_it="o" if n == 1 else "i"))
    return title, " · ".join(p for p in parts if p)


def run_tick(now: Optional[datetime] = None) -> List[Tuple[str, str]]:
    """Evaluate due reminders locally and enqueue them in `local_notifications`."""
    current = now or now_local()
    today = current.date()
    now_min = current.hour * 60 + current.minute
    queued: List[Tuple[str, str]] = []

    with db.connection():
        for uid in db.list_user_ids():
            settings = db.get_settings(uid)
            if not settings.get("notify_enabled", True):
                continue
            lang = _lang_of(settings)
            tr = _SCHED_STRINGS[lang]
            tomorrow = today + timedelta(days=1)
            events = db.list_events(uid, today.isoformat(), tomorrow.isoformat())

            def enqueue_once(key: str, title: str, body: str) -> None:
                if db.was_notification_sent(uid, key):
                    return
                db.mark_notification_sent(uid, key)
                db.enqueue_local_notification(uid, title, body, tag=key)
                queued.append((title, body))

            for start_m, lead, title, body, key in upcoming_reminders(events, today.isoformat(), settings):
                if start_m - lead <= now_min < start_m:
                    enqueue_once(key, tr["in_min"].format(m=start_m - now_min, title=title), body)

            evening_target = s.to_minutes(settings["evening_time"])
            if settings["evening_enabled"] and evening_target <= now_min <= evening_target + CATCHUP_MINUTES:
                e_title, e_body = evening_preview_text(events, db.list_todos(uid), tomorrow.isoformat(), lang=lang)
                if e_body:
                    enqueue_once(f"evening|{tomorrow.isoformat()}", e_title, e_body)

            upload_target = s.to_minutes(settings["upload_time"])
            if (
                settings["upload_enabled"]
                and today.weekday() == 6
                and upload_target <= now_min <= upload_target + CATCHUP_MINUTES
            ):
                next_monday = today + timedelta(days=1)
                if not db.get_plan_by_monday(uid, next_monday.isoformat()):
                    cw = next_monday.isocalendar()[1]
                    enqueue_once(
                        f"upload|{next_monday.isoformat()}",
                        tr["up_title"],
                        tr["up_body"].format(cw=cw),
                    )

    return queued


async def scheduler_loop(interval_seconds: int = 30) -> None:
    log.info("möbius local reminder scheduler active (every %ss)", interval_seconds)
    while True:
        try:
            await asyncio.to_thread(run_tick)
        except asyncio.CancelledError:
            raise
        except Exception:
            log.exception("Local scheduler tick failed; continuing loop")
        await asyncio.sleep(interval_seconds)
