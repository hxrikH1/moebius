"""Tests for schedule block grouping, match-day merging, free windows, and workload stats."""

from moebius import schedule as s


def test_fill_end_times_caps_at_next_event():
    events = [
        {"date": "2026-12-07", "start": "09:30", "end": None, "title": "Team Check-in", "category": "team"},
        {"date": "2026-12-07", "start": "10:30", "end": None, "title": "Pitch Training", "category": "training"},
    ]
    s.fill_end_times(events, training_duration=90)
    assert events[0]["end"] == "10:00"
    assert events[0]["end_estimated"] is True
    assert events[1]["end"] == "12:00"


def test_build_cards_merges_short_club_gaps_and_isolates_personal():
    events = [
        {"id": "1", "date": "2026-12-07", "start": "09:30", "end": "10:00", "title": "Activation", "category": "team", "source": "plan"},
        {"id": "2", "date": "2026-12-07", "start": "10:15", "end": "11:45", "title": "Pitch Session", "category": "training", "source": "plan"},
        {"id": "3", "date": "2026-12-07", "start": "12:00", "end": "12:45", "title": "Team Lunch", "category": "meal", "source": "plan"},
        {"id": "4", "date": "2026-12-07", "start": "16:00", "end": "17:00", "title": "Dentist", "category": "personal", "source": "personal"},
    ]
    cards = s.build_cards(events, "2026-12-07", min_free_minutes=45)
    assert len(cards) == 2
    assert cards[0]["category"] == "training"
    assert cards[0]["display_title"] == "Pitch Session"
    assert cards[0]["start"] == "09:30"
    assert cards[0]["end"] == "12:45"
    assert cards[0]["count"] == 3
    assert cards[1]["category"] == "personal"
    assert cards[1]["count"] == 1


def test_matchday_merges_all_pre_whistle_club_events():
    events = [
        {"id": "1", "date": "2026-12-12", "start": "10:00", "end": "10:30", "title": "Activation", "category": "team", "source": "plan"},
        {"id": "2", "date": "2026-12-12", "start": "15:30", "end": "17:30", "title": "FC Example (A)", "category": "match", "source": "plan"},
    ]
    cards = s.build_cards(events, "2026-12-12", min_free_minutes=45)
    assert len(cards) == 1
    assert cards[0]["category"] == "match"
    assert cards[0]["venue"] == "Away"
    assert cards[0]["display_title"] == "FC Example"
    assert cards[0]["start"] == "10:00"
    assert cards[0]["end"] == "17:30"

    free = s.free_windows(events, "2026-12-12", "08:00", "22:00", min_free=45)
    assert free[0]["start"] == "08:00" and free[0]["end"] == "10:00"
    assert free[1]["start"] == "17:30" and "Return travel" in free[1]["note"]


def test_week_summary_computes_hours_and_free_from():
    events = [
        {"id": "1", "date": "2026-12-07", "start": "10:00", "end": "11:30", "title": "Training", "category": "training", "source": "plan"},
        {"id": "2", "date": "2026-12-07", "start": "17:00", "end": "18:00", "title": "Yoga", "category": "personal", "source": "personal"},
    ]
    summary = s.week_summary(events, "2026-12-07", "08:00", "22:00", 45)
    assert summary["club_minutes"] == 90
    assert summary["personal_minutes"] == 60
    assert summary["sessions_count"] == 1
    assert summary["free_from"]["2026-12-07"] == "11:30"
    assert summary["free_from"]["2026-12-08"] == "all day"
