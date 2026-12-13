"""Tests for bilingual (EN + DE) rule-based chat assistant including recurring entries."""

from datetime import date

from moebius import chat, db

TODAY = date(2026, 12, 7)  # Monday
SETTINGS = dict(db.DEFAULT_SETTINGS)


def test_english_timed_entry_and_german_timed_entry():
    r_en = chat.interpret("Tomorrow 10 to 11 recovery run", [], TODAY, 9 * 60, SETTINGS)
    assert r_en["action"]["type"] == "event"
    assert r_en["action"]["event"] == {
        "title": "Recovery run",
        "date": "2026-12-08",
        "start": "10:00",
        "end": "11:00",
    }

    r_de = chat.interpret("Morgen 15 bis 16:30 Uhr Physio", [], TODAY, 9 * 60, SETTINGS)
    assert r_de["action"]["type"] == "event"
    assert r_de["action"]["event"] == {
        "title": "Physio",
        "date": "2026-12-08",
        "start": "15:00",
        "end": "16:30",
    }


def test_recurring_weekly_entries_en_and_de():
    r_en = chat.interpret("Every Tuesday 19:00 to 20:00 yoga", [], TODAY, 9 * 60, SETTINGS)
    assert r_en["action"]["type"] == "series"
    series = r_en["action"]["events"]
    assert len(series) == 4
    assert series[0]["date"] == "2026-12-08"
    assert series[1]["date"] == "2026-12-15"
    assert series[0]["title"] == "Yoga"

    r_de = chat.interpret("Jeden Donnerstag 18 Uhr Sauna für 3 Wochen", [], TODAY, 9 * 60, SETTINGS)
    assert r_de["action"]["type"] == "series"
    assert len(r_de["action"]["events"]) == 3
    assert r_de["action"]["events"][0]["date"] == "2026-12-10"


def test_duration_auto_slot_and_conflict_detection():
    existing = [
        {"id": "e1", "date": "2026-12-08", "start": "08:00", "end": "12:00", "title": "Pitch Training", "category": "training", "source": "plan"}
    ]
    slot_reply = chat.interpret("Run for 60 min tomorrow", existing, TODAY, 9 * 60, SETTINGS)
    assert "12:00–13:00" in slot_reply["text"]
    assert slot_reply["buttons"][0]["event"]["start"] == "12:00"

    clash_reply = chat.interpret("Tomorrow 10:00 to 11:00 dentist", existing, TODAY, 9 * 60, SETTINGS)
    assert "Conflicts with Pitch Training" in clash_reply["text"]
    assert clash_reply["buttons"][0]["label"].startswith("Move to 12:00")


def test_bilingual_questions_and_todos():
    events = [
        {"id": "m1", "date": "2026-12-12", "start": "15:30", "end": "17:30", "title": "Derby (H)", "category": "match", "source": "plan", "hidden": False}
    ]
    q_match = chat.interpret("When is the next match?", events, TODAY, 9 * 60, SETTINGS)
    assert q_match["events"][0]["title"] == "Derby (H)"

    q_free_de = chat.interpret("Wann habe ich morgen frei?", events, TODAY, 9 * 60, SETTINGS)
    assert "free" in q_free_de and q_free_de["free"][0]["start"] == "08:00"

    todo = chat.interpret("Todo pack recovery boots tomorrow", [], TODAY, 9 * 60, SETTINGS)
    assert todo["action"] == {"type": "todo", "text": "Pack recovery boots", "date": "2026-12-08"}


def test_italian_entries_recurrence_questions_and_todos():
    it_settings = dict(SETTINGS, language="it")

    r_it = chat.interpret("Domani dalle 10 alle 11:30 corsa", [], TODAY, 9 * 60, it_settings)
    assert r_it["action"]["type"] == "event"
    assert r_it["action"]["event"] == {
        "title": "Corsa",
        "date": "2026-12-08",
        "start": "10:00",
        "end": "11:30",
    }

    r_rec = chat.interpret("Ogni martedì alle 19 yoga per 3 settimane", [], TODAY, 9 * 60, it_settings)
    assert r_rec["action"]["type"] == "series"
    assert len(r_rec["action"]["events"]) == 3
    assert r_rec["action"]["events"][0]["date"] == "2026-12-08"
    assert "Martedì" in r_rec["text"]

    r_dur = chat.interpret("Fisioterapia per un'ora e mezza giovedì", [], TODAY, 9 * 60, it_settings)
    assert "08:00–09:30" in r_dur["text"]

    r_todo = chat.interpret("Promemoria preparare scarpe domani", [], TODAY, 9 * 60, it_settings)
    assert r_todo["action"] == {"type": "todo", "text": "Preparare scarpe", "date": "2026-12-08"}

    events = [
        {"id": "m1", "date": "2026-12-12", "start": "15:30", "end": "17:30", "title": "AC Derby (C)", "category": "match", "source": "plan", "hidden": False},
        {"id": "p1", "date": "2026-12-08", "start": "10:00", "end": "11:00", "title": "Corsa", "category": "personal", "source": "personal", "hidden": False},
    ]
    q_match = chat.interpret("Quando è la prossima partita?", events, TODAY, 9 * 60, it_settings)
    assert q_match["events"][0]["title"] == "AC Derby (C)"

    q_free = chat.interpret("Quando sono libero domani?", events, TODAY, 9 * 60, it_settings)
    assert "free" in q_free and q_free["free"][0]["start"] == "08:00"

    q_del = chat.interpret("Cancella corsa domani", events, TODAY, 9 * 60, it_settings)
    assert q_del["buttons"][0]["action"] == "delete_event"
