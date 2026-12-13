"""Trilingual (English + German + Italian) deterministic rule-based chat assistant.

Zero AI, zero cost, zero guessing:
- Understands English ("Tomorrow 10 to 11 run", "When am I free on Thursday?"),
  German ("Morgen 10 bis 11 Uhr laufen", "Wann habe ich Donnerstag frei?"),
  and Italian ("Domani dalle 10 alle 11 corsa", "Quando sono libero giovedì?").
- Supports recurring weekly personal entries in all 3 languages:
  - "Every Tuesday 19:00 yoga"
  - "Jeden Dienstag 19 Uhr Yoga"
  - "Ogni martedì alle 19 yoga"
- Auto-finds free windows when given a duration without a clock time.
- Detects conflicts and offers instant resolution buttons.
"""

from __future__ import annotations

import re
from datetime import date, timedelta
from typing import Any, Dict, List, Optional, Tuple

from . import schedule as s

WEEKDAYS_BY_LANG: Dict[str, List[str]] = {
    "en": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    "de": ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"],
    "it": ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"],
}

WEEKDAY_MAP: Dict[str, int] = {
    "monday": 0, "mon": 0, "montag": 0, "mo": 0, "lunedì": 0, "lunedi": 0, "lun": 0,
    "tuesday": 1, "tue": 1, "tues": 1, "dienstag": 1, "di": 1, "martedì": 1, "martedi": 1, "mar": 1,
    "wednesday": 2, "wed": 2, "mittwoch": 2, "mi": 2, "mercoledì": 2, "mercoledi": 2, "mer": 2,
    "thursday": 3, "thu": 3, "thur": 3, "thurs": 3, "donnerstag": 3, "do": 3, "giovedì": 3, "giovedi": 3, "gio": 3,
    "friday": 4, "fri": 4, "freitag": 4, "fr": 4, "venerdì": 4, "venerdi": 4, "ven": 4,
    "saturday": 5, "sat": 5, "samstag": 5, "sa": 5, "sabato": 5, "sab": 5,
    "sunday": 6, "sun": 6, "sonntag": 6, "so": 6, "domenica": 6, "dom": 6,
}

MONTHS: Dict[str, int] = {
    "january": 1, "januar": 1, "gennaio": 1, "jan": 1, "gen": 1,
    "february": 2, "februar": 2, "febbraio": 2, "feb": 2,
    "march": 3, "märz": 3, "maerz": 3, "marzo": 3, "mär": 3, "mar": 3,
    "april": 4, "aprile": 4, "apr": 4,
    "may": 5, "mai": 5, "maggio": 5, "mag": 5,
    "june": 6, "juni": 6, "giugno": 6, "jun": 6, "giu": 6,
    "july": 7, "juli": 7, "luglio": 7, "jul": 7, "lug": 7,
    "august": 8, "agosto": 8, "aug": 8, "ago": 8,
    "september": 9, "settembre": 9, "sep": 9, "sept": 9, "set": 9, "sett": 9,
    "october": 10, "oktober": 10, "ottobre": 10, "oct": 10, "okt": 10, "ott": 10,
    "november": 11, "novembre": 11, "nov": 11,
    "december": 12, "dezember": 12, "dicembre": 12, "dec": 12, "dez": 12, "dic": 12,
}

NUM_WORDS: Dict[str, int] = {
    "one": 1, "a": 1, "an": 1, "ein": 1, "eine": 1, "einer": 1, "einen": 1, "un": 1, "uno": 1, "una": 1,
    "two": 2, "zwei": 2, "due": 2,
    "three": 3, "drei": 3, "tre": 3,
    "four": 4, "vier": 4, "quattro": 4,
    "five": 5, "fünf": 5, "cinque": 5,
    "six": 6, "sechs": 6, "sei": 6,
    "seven": 7, "sieben": 7, "sette": 7,
    "eight": 8, "acht": 8, "otto": 8,
    "nine": 9, "neun": 9, "nove": 9,
    "ten": 10, "zehn": 10, "dieci": 10,
    "eleven": 11, "elf": 11, "undici": 11,
    "twelve": 12, "zwölf": 12, "dodici": 12,
}
_NW_PAT = "|".join(sorted(NUM_WORDS, key=len, reverse=True))
_WD_FULL = (
    "monday|tuesday|wednesday|thursday|friday|saturday|sunday|"
    "montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|"
    "lunedì|lunedi|martedì|martedi|mercoledì|mercoledi|giovedì|giovedi|venerdì|venerdi|sabato|domenica"
)
_WD_SHORT = "mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|mo|di|mi|do|fr|sa|so|lun|mar|mer|gio|ven|sab|dom"

_H = r"(?:2[0-4]|[01]?\d)(?!\d)"
_TIME_TOKEN = (
    rf"(?:{_H})"
    r"(?:\s*[:.]\s*[0-5]\d(?!\d)(?!\.)|\s*uhr\s*[0-5]\d(?!\d)(?!\s*(?:min|std|hr|h\b))|)"
    r"(?:\s*(?:am|pm)\b)?"
)
_DAYPART = (
    r"(?:in\s+the\s+morning|in\s+the\s+afternoon|in\s+the\s+evening|"
    r"di\s+mattina|di\s+pomeriggio|di\s+sera|"
    r"morgens|vormittags|mittags|nachmittags|abends|nachts|früh|"
    r"morning|afternoon|evening|tonight|"
    r"stamattina|mattina|pomeriggio|stasera|sera|stanotte|notte)"
)

SPAN_RE = re.compile(
    r"(?:\b(?:from|between|von|ab|um|at|dalle(?:\s+ore)?|tra\s+le|fra\s+le)\s+)?\b("
    + _TIME_TOKEN
    + r")\s*(?:uhr\s*)?(?:"
    + _DAYPART
    + r"\s*)?(?:-|–|—|\bto\b|\band\b|\bbis(?:\s+um)?|\balle(?:\s+ore)?\b|\be\s+le\b)\s*("
    + _TIME_TOKEN
    + r")\b\s*(?:uhr\b)?(?:\s*"
    + _DAYPART
    + r"\b)?",
    re.I,
)

SINGLE_TIME_RE = re.compile(
    r"(?:\b(?P<prep>at|from|around|um|ab|gegen|von|alle(?:\s+ore)?|ore|verso\s+le|intorno\s+alle)\s+)?\b(?P<t>"
    + _TIME_TOKEN
    + r")(?P<uhr>\s*(?:uhr|o'clock)\b)?(?P<dp>\s*"
    + _DAYPART
    + r"\b)?",
    re.I,
)

GERMAN_HALF_RE = re.compile(
    r"(?:\bum\s+)?\b(?P<kind>halb|viertel\s+vor|viertel\s+nach|viertel|dreiviertel)\s+(?P<h>\d{1,2}|"
    + _NW_PAT
    + r")\b(?:\s*uhr\b)?",
    re.I,
)

ITALIAN_SPECIAL_DUR_RE = re.compile(
    r"(?:\bper\s+)?\b(?P<it_dur>un'?\s*ora\s+e\s+mezz[ao]|mezz'?\s*ora|un'?\s*ora)\b",
    re.I,
)

DURATION_RE = re.compile(
    r"(?:\b(?:for|für|per)\s+)?\b(?:(?P<n>\d+(?:[.,]\d+)?|"
    + _NW_PAT
    + r"|anderthalb|eineinhalb|(?:a\s+|eine\s+)?half|(?:eine\s+)?halbe)\s*"
    r"(?P<unit>hours?|hrs?|hr|stunden?|std\.?|ore|ora|h|minutes?|mins?|minuten?|minuti|minuto|min\.?))(?![a-zäöüàèéìòù])",
    re.I,
)

RECUR_RE = re.compile(
    r"\b(?:every|each|weekly(?:\s+on)?|immer|jede[nrsm]?|wöchentlich(?:\s+am)?|ogni|tutte\s+le|tutti\s+i)\s+"
    r"(?P<wd>" + _WD_FULL + r"|" + _WD_SHORT + r")s?\b",
    re.I,
)

QUESTION_RE = re.compile(
    r"^\s*(when|what|how\s+(?:long|does)|do\s+i\s+have|am\s+i|show|which|where\b|is\s+there|"
    r"wann|was|wie\s+(?:lange|sieht)|hab(?:e)?\s+ich|bin\s+ich|zeig|welche|wo\b|ist\s|"
    r"quando|cosa|che\s+(?:impegni|cosa|programma)|com'?\s*è|come\s+(?:è|va)|ho\s+(?:tempo|impegni)|sono\s+libero|mostra|qual[ei]?\b|dov'?\s*è|c'?\s*è)",
    re.I,
)

DELETE_RE = re.compile(
    r"^\s*(?:delete|remove|cancel|clear|lösch(?:e|en)?|streich(?:e|en)?|entfern(?:e|en)?|"
    r"cancell(?:a|are)|elimin(?:a|are)|rimuov(?:i|ere)|annull(?:a|are))\s+(.+)$|"
    r"^\s*(.+?)\s+(?:delete|remove|cancel|löschen|streichen|absagen|cancella|elimina|rimuovi|annulla)\s*[.!]?$",
    re.I,
)

FILLER_RE = re.compile(
    r"\b(please|add|schedule|book|put|create|i\s+want\s+to|i\s+need\s+to|i'm\s+going\s+to|going\s+to|"
    r"appointment|event|calendar|into\s+my|in\s+my|o'clock|"
    r"bitte|trag(?:e)?|eintragen|ein|hinzufügen|füg(?:e)?|hinzu|ich|will|möchte|muss|gehe?|habe?|noch|mal|"
    r"einen?\s+termin|termin|kalender|in\s+den|uhr|"
    r"per\s+favore|aggiungi|inserisci|segna|metti|prenota|crea|voglio|vorrei|devo|vado\s+a|"
    r"un\s+impegno|impegno|appuntamento|nel\s+calendario|in\s+calendario|calendario|"
    r"abends?|morgens|nachmittags?|vormittags?|nachts|früh|mittags|"
    r"tonight|morning|afternoon|evening|"
    r"stamattina|mattina|pomeriggio|stasera|sera|stanotte)\b",
    re.I,
)

_CHAT_STRINGS: Dict[str, Dict[str, str]] = {
    "en": {
        "today": "today",
        "tomorrow": "tomorrow",
        "in2": "in 2 days",
        "unscheduled": "unscheduled",
        "empty_hint": 'Try e.g. "Tomorrow 10 to 11 run", "Morgen 10 bis 11 laufen", or "Domani dalle 10 alle 11 corsa".',
        "no_free": "No free windows left {day}.",
        "free_head": "{day} you are free:",
        "not_found": "Nothing matching found in your calendar.",
        "week_empty": "No events scheduled yet for CW {cw}.",
        "week_head": "CW {cw} highlights (excluding check-ins & meals):",
        "day_empty": "{day} has nothing scheduled.",
        "day_head": "{day} on your schedule:",
        "del_one": "Delete this personal entry?",
        "del_many": "Which entry should I delete?",
        "del_btn": "Delete {day} {time}",
        "del_none": "No matching personal entry found. Club plan items can be hidden by tapping them.",
        "recur_need_time": 'Please include a start time for recurring entries, e.g. "Every Tuesday 19:00 yoga".',
        "recur_ok": "Scheduled every {wd} ({n} weeks):",
        "daily_hint": 'For repeating entries, specify a weekday like "Every Tuesday 19:00 yoga".',
        "what_add": 'What should I add? Try "Run tomorrow 10 to 11" or "Todo pack boots".',
        "todo_dated": "Added to-do for {day}.",
        "todo_plain": "Added to-do.",
        "default_title": "Personal Entry",
        "no_slot": "No {dur} free window available {day}.",
        "slot_ask": "{s}–{e} is free {day}. Schedule it?",
        "add_btn": "Add {s}–{e}",
        "too_late": "That time is too close to midnight to schedule.",
        "passed_ask": "{s} has already passed today. When did you mean?",
        "tomorrow_btn": "Tomorrow {s}–{e}",
        "today_anyway": "Log for today anyway",
        "conflict": "Conflicts with {names}.",
        "anyway_btn": "Schedule anyway",
        "move_btn": "Move to {s}–{e}",
        "scheduled": "Scheduled:",
        "scheduled_for": "Scheduled for {day}:",
    },
    "de": {
        "today": "heute",
        "tomorrow": "morgen",
        "in2": "übermorgen",
        "unscheduled": "ohne Uhrzeit",
        "empty_hint": 'Schreib z. B. „Morgen 10 bis 11 Uhr laufen“ oder „Wann habe ich Donnerstag frei?“. ',
        "no_free": "{day} ist nichts mehr frei.",
        "free_head": "{day} hast du frei:",
        "not_found": "Dazu finde ich im Kalender nichts.",
        "week_empty": "Für KW {cw} ist noch nichts im Kalender.",
        "week_head": "KW {cw} (ohne Treffs und Essen):",
        "day_empty": "{day} steht nichts im Kalender.",
        "day_head": "{day} steht an:",
        "del_one": "Soll ich diesen Eintrag löschen?",
        "del_many": "Welchen Eintrag soll ich löschen?",
        "del_btn": "{day} {time} löschen",
        "del_none": "Keinen passenden eigenen Eintrag gefunden. Vereinstermine kannst du per Antippen ausblenden.",
        "recur_need_time": 'Bitte gib eine Uhrzeit für Wiederholungen an, z. B. „Jeden Dienstag 19:00 Yoga“.',
        "recur_ok": "Jeden {wd} eingetragen ({n} Wochen):",
        "daily_hint": 'Bitte nenne einen Wochentag, z. B. „Jeden Dienstag 19:00 Yoga“.',
        "what_add": 'Was soll ich eintragen? Z. B. „Laufen morgen 10 bis 11“.',
        "todo_dated": "Als To-do für {day} notiert.",
        "todo_plain": "Als To-do notiert.",
        "default_title": "Eigener Termin",
        "no_slot": "{day} ist kein Platz für {dur} frei.",
        "slot_ask": "{s}–{e} ist {day} frei. Eintragen?",
        "add_btn": "{s}–{e} eintragen",
        "too_late": "So spät am Tag kann nichts mehr eingetragen werden.",
        "passed_ask": "{s} Uhr ist heute schon vorbei. Wann meinst du?",
        "tomorrow_btn": "Morgen {s}–{e}",
        "today_anyway": "Heute nachtragen",
        "conflict": "Conflicts with {names}.",
        "anyway_btn": "Trotzdem eintragen",
        "move_btn": "Move to {s}–{e}",
        "scheduled": "Eingetragen:",
        "scheduled_for": "Eingetragen für {day}:",
    },
    "it": {
        "today": "oggi",
        "tomorrow": "domani",
        "in2": "dopodomani",
        "unscheduled": "senza orario",
        "empty_hint": 'Prova ad es. "Domani dalle 10 alle 11 corsa" o "Quando sono libero giovedì?".',
        "no_free": "Nessuna finestra libera {day}.",
        "free_head": "{day} sei libero:",
        "not_found": "Nessun impegno corrispondente trovato in calendario.",
        "week_empty": "Nessun evento in calendario per la settimana {cw}.",
        "week_head": "Settimana {cw} (esclusi ritrovi e pasti):",
        "day_empty": "{day} non c'è nulla in programma.",
        "day_head": "{day} in programma:",
        "del_one": "Vuoi eliminare questo impegno personale?",
        "del_many": "Quale impegno devo eliminare?",
        "del_btn": "Elimina {day} {time}",
        "del_none": "Nessun impegno personale trovato. Gli eventi del club si possono nascondere toccandoli.",
        "recur_need_time": 'Indica un orario per gli impegni ricorrenti, es. "Ogni martedì alle 19 yoga".',
        "recur_ok": "Programmato ogni {wd} ({n} settimane):",
        "daily_hint": 'Per le ripetizioni indica un giorno della settimana, es. "Ogni martedì alle 19 yoga".',
        "what_add": 'Cosa devo aggiungere? Prova "Corsa domani dalle 10 alle 11" o "Promemoria scarpe".',
        "todo_dated": "Promemoria aggiunto per {day}.",
        "todo_plain": "Promemoria aggiunto.",
        "default_title": "Impegno personale",
        "no_slot": "Nessuna finestra libera di {dur} {day}.",
        "slot_ask": "{s}–{e} è libero {day}. Programmare?",
        "add_btn": "Aggiungi {s}–{e}",
        "too_late": "Orario troppo vicino a mezzanotte per programmare.",
        "passed_ask": "Le {s} sono già passate oggi. Quando intendevi?",
        "tomorrow_btn": "Domani {s}–{e}",
        "today_anyway": "Registra comunque per oggi",
        "conflict": "In conflitto con {names}.",
        "anyway_btn": "Programma comunque",
        "move_btn": "Sposta a {s}–{e}",
        "scheduled": "Programmato:",
        "scheduled_for": "Programmato per {day}:",
    },
}


def _tr(lang: str, key: str, **kwargs: Any) -> str:
    table = _CHAT_STRINGS.get(lang, _CHAT_STRINGS["en"])
    tmpl = table.get(key, _CHAT_STRINGS["en"][key])
    return tmpl.format(**kwargs) if kwargs else tmpl


def relative_day_label(target: date, today: date, capitalize: bool = False, lang: str = "en") -> str:
    days = WEEKDAYS_BY_LANG.get(lang, WEEKDAYS_BY_LANG["en"])
    if target == today:
        txt = _tr(lang, "today")
    elif target == today + timedelta(days=1):
        txt = _tr(lang, "tomorrow")
    elif target == today + timedelta(days=2):
        txt = _tr(lang, "in2")
    else:
        txt = f"{days[target.weekday()]}, {target.day:02d}.{target.month:02d}."
    return txt[0].upper() + txt[1:] if capitalize else txt


def _describe_event(ev: Dict[str, Any], lang: str = "en") -> Dict[str, Any]:
    span = f"{ev['start']}–{ev['end']}" if ev.get("start") else _tr(lang, "unscheduled")
    return {
        "id": ev.get("id"),
        "title": ev["title"],
        "time": span,
        "category": ev["category"],
        "date": ev["date"],
    }


def extract_recurrence(text: str, today: date) -> Tuple[Optional[int], date, str]:
    """Detect weekly recurrence in EN ('Every Tuesday'), DE ('Jeden Dienstag'), IT ('Ogni martedì')."""
    m = RECUR_RE.search(text)
    if not m:
        return None, today, text
    wd_token = m.group("wd").lower().rstrip("s")
    wd = WEEKDAY_MAP.get(wd_token)
    if wd is None:
        return None, today, text
    offset = (wd - today.weekday()) % 7
    first = today + timedelta(days=offset)
    rest = text[: m.start()] + " " + text[m.end() :]
    weeks = 4
    wm = re.search(r"\b(?:for|für|per)\s+(\d)\s*(?:weeks?|wochen?|settiman[ea])\b", rest, re.I)
    if wm:
        weeks = max(2, min(8, int(wm.group(1))))
        rest = rest[: wm.start()] + " " + rest[wm.end() :]
    return weeks, first, rest


def extract_date(text: str, today: date) -> Tuple[date, str, bool]:
    """Return (resolved_date, text_without_date, explicitly_mentioned) across EN, DE, and IT."""
    def strip_match(match: re.Match[str]) -> str:
        return text[: match.start()] + " " + text[match.end() :]

    # ISO YYYY-MM-DD
    m = re.search(r"\b(20\d{2})-(\d{2})-(\d{2})\b", text)
    if m:
        try:
            d = date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
            return d, strip_match(m), True
        except ValueError:
            pass

    # DD.MM.[YYYY] or DD/MM/[YYYY]
    m = re.search(r"\b(?:on\s+|am\s+|il\s+)?(\d{1,2})[./]\s*(\d{1,2})[./]?(?:\s*(\d{4}|\d{2}))?(?!\d)", text, re.I)
    if m and ("." in m.group(0) or "/" in m.group(0)):
        after = text[m.end() :].lstrip().lower()
        if not after.startswith("uhr") and not re.match(r"^(?:am|pm)\b", after):
            year = int(m.group(3)) if m.group(3) else today.year
            year = year + 2000 if year < 100 else year
            try:
                d = date(year, int(m.group(2)), int(m.group(1)))
                if not m.group(3) and d < today - timedelta(days=60):
                    d = date(year + 1, d.month, d.day)
                cleaned = re.sub(
                    r"\b(?:on\s+|am\s+|il\s+)?(?:" + _WD_FULL + r")s?\b,?",
                    " ",
                    strip_match(m),
                    flags=re.I,
                )
                return d, cleaned, True
            except ValueError:
                pass

    # Named month: "15 Dec", "Dec 15", "am 15. Dezember", "il 15 dicembre"
    month_pat = "|".join(sorted(MONTHS, key=len, reverse=True))
    m = re.search(rf"\b(?:on\s+|am\s+|il\s+)?(\d{{1,2}})(?:st|nd|rd|th|°|\.)?\s+(?:of\s+|di\s+)?({month_pat})\b\.?", text, re.I)
    if not m:
        m_rev = re.search(rf"\b(?:on\s+)?({month_pat})\.?\s+(\d{{1,2}})(?:st|nd|rd|th)?\b", text, re.I)
        if m_rev:
            try:
                d = date(today.year, MONTHS[m_rev.group(1).lower()], int(m_rev.group(2)))
                if d < today - timedelta(days=60):
                    d = date(today.year + 1, d.month, d.day)
                return d, strip_match(m_rev), True
            except ValueError:
                pass
    else:
        try:
            d = date(today.year, MONTHS[m.group(2).lower()], int(m.group(1)))
            if d < today - timedelta(days=60):
                d = date(today.year + 1, d.month, d.day)
            return d, strip_match(m), True
        except ValueError:
            pass

    m = re.search(r"\bday\s+after\s+tomorrow\b|\bübermorgen\b|\buebermorgen\b|\bdopodomani\b", text, re.I)
    if m:
        return today + timedelta(days=2), strip_match(m), True

    m = re.search(r"\btoday\b|\btonight\b|\bheute\b|\boggi\b|\bstasera\b|\bstamattina\b", text, re.I)
    if m:
        return today, strip_match(m), True

    m = re.search(r"\btomorrow\b|\bmorgen\b(?!s)|\bdomani\b", text, re.I)
    if m and not re.search(rf"\b(?:{_WD_FULL})\s+morgen\b", text, re.I):
        return today + timedelta(days=1), strip_match(m), True

    # Italian post-modifier: "lunedì prossimo", "martedì della prossima settimana"
    m_it_post = re.search(
        r"\b(?:il\s+)?(?P<wd>" + _WD_FULL + r")(?P<post>\s+(?:prossim[oa]|della\s+prossima\s+settimana|di\s+questa\s+settimana))\b",
        text,
        re.I,
    )
    if m_it_post:
        wd = WEEKDAY_MAP[m_it_post.group("wd").lower()]
        offset = (wd - today.weekday()) % 7
        post = m_it_post.group("post").lower()
        if "settimana" in post and "prossima" in post:
            monday = today - timedelta(days=today.weekday()) + timedelta(days=7)
            return monday + timedelta(days=wd), strip_match(m_it_post), True
        if offset == 0 and "prossim" in post:
            offset = 7
        return today + timedelta(days=offset), strip_match(m_it_post), True

    m = re.search(
        r"\b(?:on\s+|am\s+|il\s+)?"
        r"((?:über)?nächste[nrs]?\s+(?:woche\s+)?|next\s+(?:week\s+)?|this\s+|kommende[nrs]?\s+|diese[nrs]?\s+|"
        r"prossim[oa]\s+(?:settimana\s+)?|settimana\s+prossima\s+|quest[oa]\s+)?"
        r"(" + _WD_FULL + r")s?(?:\s+(?:früh|morgen|morning|mattina))?\b|"
        r"\b(?:on\s+|am\s+|il\s+)?(" + _WD_SHORT + r")\b\.?(?=[\s,]+(?:\d|at|from|um|ab|von|alle|dalle|ore|halb|viertel|free|frei|libero))",
        text,
        re.I,
    )
    if m:
        token = (m.group(2) or m.group(3)).lower()
        wd = WEEKDAY_MAP[token]
        offset = (wd - today.weekday()) % 7
        prefix = (m.group(1) or "").lower()
        if "woche" in prefix or "week" in prefix or "settimana" in prefix:
            monday = today - timedelta(days=today.weekday()) + timedelta(days=7)
            return monday + timedelta(days=wd), strip_match(m), True
        if offset == 0 and re.search(r"next|nächste|kommende|prossim", prefix):
            offset = 7
        return today + timedelta(days=offset), strip_match(m), True

    return today, text, False


def extract_duration(text: str) -> Tuple[Optional[int], str]:
    m_it = ITALIAN_SPECIAL_DUR_RE.search(text)
    if m_it:
        phrase = m_it.group("it_dur").lower()
        if "e mezz" in phrase:
            mins = 90
        elif phrase.startswith("mezz"):
            mins = 30
        else:
            mins = 60
        return mins, text[: m_it.start()] + " " + text[m_it.end() :]

    m = DURATION_RE.search(text)
    if not m:
        return None, text
    raw = m.group("n").lower().strip()
    if raw in ("anderthalb", "eineinhalb"):
        val = 1.5
    elif "half" in raw or "halbe" in raw:
        val = 0.5
    elif raw in NUM_WORDS:
        val = float(NUM_WORDS[raw])
    else:
        val = float(raw.replace(",", "."))
    unit = m.group("unit").lower()
    is_hours = unit.startswith(("h", "s", "or"))
    minutes = int(round(val * (60 if is_hours else 1)))
    if not 5 <= minutes <= 720:
        return None, text
    return minutes, text[: m.start()] + " " + text[m.end() :]


def _token_to_minutes(token: str) -> Tuple[int, Optional[str]]:
    ap_match = re.search(r"\b(am|pm)\b", token, re.I)
    ampm = ap_match.group(1).lower() if ap_match else None
    nums = re.findall(r"\d+", token)
    h = int(nums[0])
    m = int(nums[1]) if len(nums) > 1 else 0
    if ampm == "pm" and h < 12:
        h += 12
    elif ampm == "am" and h == 12:
        h = 0
    return (0 if h == 24 else h) * 60 + m, ampm


def _adjust_daypart(minutes: int, explicit_ampm: Optional[str], full_text: str) -> int:
    if explicit_ampm or minutes >= 12 * 60:
        return minutes
    if (
        re.search(
            r"\b(evening|afternoon|tonight|abends?|nachmittags?|heute abend|pomeriggio|sera|stasera)\b",
            full_text,
            re.I,
        )
        and minutes >= 60
    ):
        return minutes + 720
    if re.search(r"\b(morning|morgens|früh|nachts|vormittags?|mattina|stamattina|notte|stanotte)\b", full_text, re.I):
        return minutes
    if 60 <= minutes < 6 * 60:
        return minutes + 720
    return minutes


def extract_time(text: str) -> Tuple[Optional[int], Optional[int], str]:
    m = SPAN_RE.search(text)
    if m:
        a, ap_a = _token_to_minutes(m.group(1))
        b, ap_b = _token_to_minutes(m.group(2))
        if not re.match(
            r"\s*(reps?|sets?|wdh|wiederholung|sätze|saetze|ripetizioni|serie|times\b|volte\b|mal\b|x\b|km\b|kg\b)",
            text[m.end() :],
            re.I,
        ):
            a = _adjust_daypart(a, ap_a, text)
            b = _adjust_daypart(b, ap_b, text)
            if b <= a and b + 720 < 24 * 60 and b + 720 > a:
                b += 720
            return a, b, text[: m.start()] + " " + text[m.end() :]

    m = GERMAN_HALF_RE.search(text)
    if m:
        raw_h = m.group("h").lower()
        h = NUM_WORDS.get(raw_h) or (int(raw_h) if raw_h.isdigit() else None)
        if h is not None and h <= 24:
            kind = re.sub(r"\s+", " ", m.group("kind").lower())
            offsets = {"halb": -30, "viertel vor": -15, "viertel nach": 15, "viertel": -45, "dreiviertel": -15}
            mins = h * 60 + offsets[kind]
            if mins >= 0:
                return _adjust_daypart(mins, None, text), None, text[: m.start()] + " " + text[m.end() :]

    for m in SINGLE_TIME_RE.finditer(text):
        tok = m.group("t")
        has_clue = bool(m.group("uhr") or m.group("prep") or re.search(r"[:.]|uhr|\b(?:am|pm)\b", tok, re.I))
        if not has_clue or re.match(
            r"\s*(km|kg|min|mins|minutes|minuti|hr|hrs|hours|ore|ora|std|stunde|sets?|reps?|serie|sätze|saetze|mal\b|volte\b|x\b|€|euro|\$|%)",
            text[m.end() :],
            re.I,
        ):
            continue
        mins, ap = _token_to_minutes(tok)
        return _adjust_daypart(mins, ap, text), None, text[: m.start()] + " " + text[m.end() :]

    return None, None, text


def build_title(raw: str) -> str:
    t = re.sub(
        r"^\s*(?:to-?do|task|remind\s+me(?:\s+to)?|remember\s+to|"
        r"aufgabe|merk(?:e)?(?:\s+dir)?|erinner(?:e)?\s+mich(?:\s+an|\s+daran)?|"
        r"promemoria|da\s+fare|compito|ricordami(?:\s+di)?|ricorda(?:\s+di)?)\b\s*:?",
        " ",
        raw,
        flags=re.I,
    )
    cleaned = FILLER_RE.sub(" ", t)
    if len(re.sub(r"[^A-Za-zÄÖÜäöüßÀÈÉÌÒÙàèéìòù0-9]", "", cleaned)) < 2:
        cleaned = t
    cleaned = re.sub(
        r"(?:^|\s)(?:on|at|from|to|for|around|with|am|um|von|bis|ab|für|gegen|zum|zur|dann|und|and|"
        r"il|alle|dalle|per|con|poi|e|,|-|–|:)(?=\s*$)",
        " ",
        cleaned,
        flags=re.I,
    )
    cleaned = re.sub(
        r"^\s*(?:on|at|from|to|for|around|am|um|von|bis|ab|für|gegen|dann|und|and|"
        r"il|alle|dalle|per|di|poi|e|,|-|–|:)\s+",
        " ",
        cleaned,
        flags=re.I,
    )
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" ,.-–:;!")
    if not cleaned:
        return ""
    return (cleaned[0].upper() + cleaned[1:])[:120]


def _answer_question(
    text: str,
    events: List[Dict[str, Any]],
    today: date,
    now_min: int,
    settings: Dict[str, Any],
    lang: str,
) -> Dict[str, Any]:
    target_date, _, mentioned = extract_date(text, today)
    low = text.lower()
    days = WEEKDAYS_BY_LANG.get(lang, WEEKDAYS_BY_LANG["en"])

    # 1. Free-time query (EN + DE + IT)
    if re.search(r"\bfree\b|\bfrei\b|\bliber[oa]\b|\bopen\b|\bgaps?\b|\bslots?\b|\blücke|\bzeit\b|\btempo\b", low):
        after = now_min if target_date == today else None
        windows = s.free_windows(
            events,
            target_date.isoformat(),
            day_start=settings["day_start"],
            day_end=settings["day_end"],
            min_free=settings["min_free_minutes"],
            after_min=after,
        )
        label_cap = relative_day_label(target_date, today, capitalize=True, lang=lang)
        label_low = relative_day_label(target_date, today, capitalize=False, lang=lang)
        if not windows:
            return {"text": _tr(lang, "no_free", day=label_cap if lang == "de" else label_low)}
        return {
            "text": _tr(lang, "free_head", day=label_cap),
            "free": [dict(w, date=target_date.isoformat()) for w in windows],
        }

    # 2. "When is next match / training / physio..." (EN + DE + IT)
    kw_match = re.search(
        r"\b(match|game|spiel|partita|gara|amichevole|training|practice|allenamento|seduta|"
        r"meet|treff|ritrovo|departure|abfahrt|partenza|trasferta|meeting|besprechung|riunione|"
        r"gym|kraft|palestra|press|pressekonferenz|conferenza|u23|primavera|"
        r"meal|essen|pranzo|cena|physio|fisioterapia|fisio|treatment|behandlung|terapia)\w*",
        low,
    )
    if re.match(r"^\s*(?:when|wann|quando)\b", low) and kw_match:
        word = kw_match.group(1)

        def matches_event(ev: Dict[str, Any]) -> bool:
            if ev.get("hidden"):
                return False
            if word in ("match", "game", "spiel", "partita", "gara", "amichevole"):
                if re.search(r"u\s?-?\d{2}|youth|nachwuchs|primavera", low):
                    return ev["category"] in ("match", "u23")
                return ev["category"] == "match"
            if word in ("training", "practice", "allenamento", "seduta"):
                return ev["category"] == "training" or word in ev["title"].lower()
            if word in ("physio", "fisioterapia", "fisio", "treatment", "behandlung", "terapia"):
                return ev["category"] == "individual" or word in ev["title"].lower()
            return word in ev["title"].lower()

        upcoming = [
            ev
            for ev in events
            if matches_event(ev)
            and (
                (mentioned and ev["date"] == target_date.isoformat())
                or (
                    not mentioned
                    and (
                        ev["date"] > today.isoformat()
                        or (
                            ev["date"] == today.isoformat()
                            and (not ev.get("start") or s.effective_start(ev) >= now_min)
                        )
                    )
                )
            )
        ]
        upcoming.sort(key=lambda ev: (ev["date"], ev.get("start") or "99:99"))
        if upcoming:
            first_day = date.fromisoformat(upcoming[0]["date"])
            return {
                "text": f"{relative_day_label(first_day, today, capitalize=True, lang=lang)}:",
                "events": [_describe_event(ev, lang=lang) for ev in upcoming[: (4 if mentioned else 1)]],
            }
        return {"text": _tr(lang, "not_found")}

    # 3. Week overview (EN + DE + IT)
    if re.search(r"\bweek\b|\bwoche\b|\bsettimana\b", low) and not mentioned:
        monday = today - timedelta(days=today.weekday())
        if re.search(r"\bnext\b|\bnächste|\bprossim[oa]", low):
            monday += timedelta(days=7)
        sunday_iso = (monday + timedelta(days=6)).isoformat()
        important = [
            ev
            for ev in events
            if monday.isoformat() <= ev["date"] <= sunday_iso
            and not ev.get("hidden")
            and ev["category"] in ("training", "match", "personal", "individual", "club", "u23", "travel")
        ]
        cw = monday.isocalendar()[1]
        if not important:
            return {"text": _tr(lang, "week_empty", cw=cw)}
        return {
            "text": _tr(lang, "week_head", cw=cw),
            "events": [
                dict(_describe_event(ev, lang=lang), day=days[date.fromisoformat(ev["date"]).weekday()][:3])
                for ev in important
            ],
        }

    # 4. Day schedule
    day_list = [ev for ev in events if ev["date"] == target_date.isoformat() and not ev.get("hidden")]
    label = relative_day_label(target_date, today, capitalize=True, lang=lang)
    if not day_list:
        return {"text": _tr(lang, "day_empty", day=label)}
    day_list.sort(key=lambda ev: ev.get("start") or "00:00")
    return {
        "text": _tr(lang, "day_head", day=label),
        "events": [_describe_event(ev, lang=lang) for ev in day_list],
    }


def interpret(
    text: str,
    events: List[Dict[str, Any]],
    today: date,
    now_min: int,
    settings: Dict[str, Any],
) -> Dict[str, Any]:
    """Parse user chat text (EN, DE, or IT) into an answer dict with optional `action` or `buttons`."""
    lang = str(settings.get("language") or "en").lower()
    if lang not in ("en", "de", "it"):
        lang = "en"
    days = WEEKDAYS_BY_LANG[lang]

    cleaned = re.sub(r"\s+", " ", (text or "")).strip()
    if not cleaned:
        return {"text": _tr(lang, "empty_hint")}

    if QUESTION_RE.match(cleaned) or cleaned.endswith("?"):
        return _answer_question(cleaned, events, today, now_min, settings, lang=lang)

    # Delete personal entry
    dm = DELETE_RE.match(cleaned)
    if dm:
        body = dm.group(1) or dm.group(2)
        d, rem, mentioned = extract_date(body, today)
        start_m, _, rem = extract_time(rem)
        keyword = build_title(rem).lower()
        hits = [
            ev
            for ev in events
            if ev.get("source") == "personal"
            and ev["date"] >= today.isoformat()
            and (not mentioned or ev["date"] == d.isoformat())
            and (start_m is None or ev.get("start") == s.to_hhmm(start_m))
            and (not keyword or keyword in ev["title"].lower() or ev["title"].lower() in keyword)
        ]
        if hits:
            prompt = _tr(lang, "del_one") if len(hits) == 1 else _tr(lang, "del_many")
            return {
                "text": prompt,
                "events": [_describe_event(ev, lang=lang) for ev in hits[:4]],
                "buttons": [
                    {
                        "label": _tr(
                            lang,
                            "del_btn",
                            day=relative_day_label(date.fromisoformat(ev["date"]), today, True, lang=lang),
                            time=ev.get("start") or "",
                        ).strip(),
                        "action": "delete_event",
                        "id": ev["id"],
                    }
                    for ev in hits[:4]
                ],
            }
        return {"text": _tr(lang, "del_none")}

    # Weekly recurring personal entry (EN + DE + IT)
    recur_weeks, recur_first, after_recur = extract_recurrence(cleaned, today)
    if recur_weeks:
        dur, after_dur = extract_duration(after_recur)
        start_m, end_m, after_time = extract_time(after_dur)
        title = build_title(after_time) or _tr(lang, "default_title")
        if start_m is None:
            return {"text": _tr(lang, "recur_need_time")}
        if end_m is None or end_m <= start_m:
            end_m = min(start_m + (dur or 60), 24 * 60 - 1)
        series_items = []
        for w in range(recur_weeks):
            dt = recur_first + timedelta(days=7 * w)
            series_items.append(
                {
                    "title": title,
                    "date": dt.isoformat(),
                    "start": s.to_hhmm(start_m),
                    "end": s.to_hhmm(end_m),
                }
            )
        wd_name = days[recur_first.weekday()]
        return {
            "text": _tr(lang, "recur_ok", wd=wd_name, n=recur_weeks),
            "action": {"type": "series", "events": series_items},
        }

    if re.search(r"\b(daily|täglich|ogni\s+giorno|quotidianamente)\b", cleaned, re.I):
        return {"text": _tr(lang, "daily_hint")}

    is_todo = bool(
        re.match(
            r"^\s*(to-?do|task|remind|remember|aufgabe|merk|erinner|promemoria|da\s+fare|compito|ricorda)",
            cleaned,
            re.I,
        )
    )
    target_date, rem, mentioned = extract_date(cleaned, today)
    duration, rem = extract_duration(rem)
    start_m, end_m, rem = extract_time(rem)
    title = build_title(rem)

    if start_m is None and (duration is None or is_todo):
        if not title:
            return {"text": _tr(lang, "what_add")}
        msg = (
            _tr(lang, "todo_dated", day=relative_day_label(target_date, today, lang=lang))
            if mentioned
            else _tr(lang, "todo_plain")
        )
        return {
            "text": msg,
            "action": {
                "type": "todo",
                "text": title,
                "date": target_date.isoformat() if mentioned else None,
            },
        }

    if not title:
        title = _tr(lang, "default_title")

    # Duration without start time -> suggest first available free recovery slot
    if start_m is None and duration is not None:
        slot = s.find_slot(
            events,
            target_date.isoformat(),
            duration,
            after_min=now_min if target_date == today else None,
            day_start=settings["day_start"],
            day_end=settings["day_end"],
        )
        if not slot:
            return {
                "text": _tr(
                    lang,
                    "no_slot",
                    dur=s.format_duration(duration),
                    day=relative_day_label(target_date, today, lang=lang),
                )
            }
        proposal = {"title": title, "date": target_date.isoformat(), "start": slot[0], "end": slot[1]}
        return {
            "text": _tr(
                lang,
                "slot_ask",
                s=slot[0],
                e=slot[1],
                day=relative_day_label(target_date, today, lang=lang),
            ),
            "buttons": [{"label": _tr(lang, "add_btn", s=slot[0], e=slot[1]), "action": "create_event", "event": proposal}],
        }

    assert start_m is not None
    if end_m is None:
        end_m = start_m + (duration or 60)
    if end_m <= start_m or end_m >= 24 * 60:
        end_m = min(start_m + (duration or 60), 24 * 60 - 1)
    if end_m - start_m < 5:
        return {"text": _tr(lang, "too_late")}

    proposal = {
        "title": title,
        "date": target_date.isoformat(),
        "start": s.to_hhmm(start_m),
        "end": s.to_hhmm(end_m),
    }

    if target_date == today and not mentioned and start_m < now_min:
        tomorrow = today + timedelta(days=1)
        return {
            "text": _tr(lang, "passed_ask", s=proposal["start"]),
            "buttons": [
                {
                    "label": _tr(lang, "tomorrow_btn", s=proposal["start"], e=proposal["end"]),
                    "action": "create_event",
                    "event": dict(proposal, date=tomorrow.isoformat()),
                },
                {
                    "label": _tr(lang, "today_anyway"),
                    "action": "create_event",
                    "event": proposal,
                },
            ],
        }

    clashes = s.find_conflicts(events, proposal["date"], proposal["start"], proposal["end"])
    if clashes:
        names = ", ".join(f"{c['title']} ({c['start']}–{c['end']})" for c in clashes[:2])
        buttons: List[Dict[str, Any]] = [
            {"label": _tr(lang, "anyway_btn"), "action": "create_event", "event": proposal}
        ]
        alt = s.find_slot(
            events,
            proposal["date"],
            end_m - start_m,
            after_min=max(start_m, now_min if target_date == today else 0),
            day_start=settings["day_start"],
            day_end=settings["day_end"],
        )
        if alt:
            buttons.insert(
                0,
                {
                    "label": _tr(lang, "move_btn", s=alt[0], e=alt[1]),
                    "action": "create_event",
                    "event": dict(proposal, start=alt[0], end=alt[1]),
                },
            )
        return {"text": _tr(lang, "conflict", names=names), "buttons": buttons}

    return {"text": _tr(lang, "scheduled"), "action": {"type": "event", "event": proposal}}
