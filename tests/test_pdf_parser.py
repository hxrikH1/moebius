"""Tests for bilingual (EN + DE) deterministic PDF schedule parser."""

import pytest

from moebius import pdf_parser
from tests.conftest import build_vector_plan_pdf


def test_classify_event_fixes_testspiel_bug():
    # In trainingswoche, `testspiel` was matched in the training regex and excluded simultaneously
    assert pdf_parser.classify_event("Testspiel vs. Hansa", "black") == "match"
    assert pdf_parser.classify_event("Friendly Match (H)", "black") == "match"
    assert pdf_parser.classify_event("Pitch Training", "black") == "training"
    assert pdf_parser.classify_event("Kraft & Athletik", "black") == "training"


def test_parse_english_weekly_pdf():
    cols = [
        ("Monday", "07.12.2026", [("09:30 AM", (0, 0, 0)), ("Team Briefing", (0, 0, 0)), ("", (0, 0, 0)), ("10:30 AM", (0, 0, 0)), ("Pitch Training", (0, 0, 0))], [("Physio Treatment", (0.1, 0.3, 0.9))]),
        ("Tuesday", "08.12.2026", [("10:00", (0, 0, 0)), ("Strength Session", (0, 0, 0))], []),
        ("Wednesday", "09.12.2026", [("Day Off", (0.1, 0.6, 0.2))], []),
        ("Thursday", "10.12.2026", [("11:00", (0, 0, 0)), ("Pitch Training", (0, 0, 0)), ("Meet: 10:15", (0, 0, 0))], []),
        ("Friday", "11.12.2026", [("14:00", (0, 0, 0)), ("Press Conference", (0.9, 0.45, 0.05))], []),
        ("Saturday", "12.12.2026", [], [("03:30 PM", (0.85, 0.1, 0.1)), ("SV Opponent (H)", (0.85, 0.1, 0.1))]),
        ("Sunday", "13.12.2026", [("10:00", (0, 0, 0)), ("Recovery Run", (0, 0, 0))], []),
    ]
    raw = build_vector_plan_pdf("First Team Schedule CW 50 - Season 2026/27", cols, draw_divider=True)
    parsed = pdf_parser.parse_plan_pdf(raw)

    assert parsed["monday"] == "2026-12-07"
    assert parsed["iso_week"] == 50
    assert parsed["season"] == "2026/27"

    by_day = {}
    for ev in parsed["events"]:
        by_day.setdefault(ev["date"], []).append(ev)

    mon = by_day["2026-12-07"]
    assert mon[0]["start"] == "09:30" and mon[0]["category"] == "team"
    assert mon[1]["start"] == "10:30" and mon[1]["category"] == "training"
    assert mon[2]["start"] is None and mon[2]["half_day"] == "afternoon"

    thu = by_day["2026-12-10"][0]
    assert thu["meet"] == "10:15"

    sat = by_day["2026-12-12"][0]
    assert sat["start"] == "15:30" and sat["category"] == "match"


def test_parse_german_weekly_pdf_and_ligature_repair():
    cols = [
        ("Montag", "07.12.2026", [("10:00 Uhr", (0, 0, 0)), ("Tre$punkt Kabine", (0, 0, 0))], []),
        ("Dienstag", "08.12.2026", [("11:00 Uhr", (0, 0, 0)), ("Training", (0, 0, 0))], []),
        ("Mittwoch", "09.12.2026", [("Frei", (0, 0, 0))], []),
        ("Donnerstag", "10.12.2026", [("10:30 Uhr", (0, 0, 0)), ("Kraft", (0, 0, 0))], []),
        ("Freitag", "11.12.2026", [("14:00 Uhr", (0, 0, 0)), ("Abschlusstraining", (0, 0, 0))], []),
        ("Samstag", "12.12.2026", [("13:00 Uhr", (0.85, 0.1, 0.1)), ("Testspiel FC Nord", (0.85, 0.1, 0.1))], []),
        ("Sonntag", "13.12.2026", [("10:30 Uhr", (0, 0, 0)), ("Auslaufen", (0, 0, 0))], []),
    ]
    raw = build_vector_plan_pdf("Trainingsplan KW 50 Saison 2026/27", cols, draw_divider=False)
    parsed = pdf_parser.parse_plan_pdf(raw)

    assert parsed["monday"] == "2026-12-07"
    titles = [e["title"] for e in parsed["events"]]
    assert "Treffpunkt Kabine" in titles
    sat = [e for e in parsed["events"] if e["date"] == "2026-12-12"][0]
    assert sat["category"] == "match"


def test_parse_italian_weekly_pdf():
    cols = [
        ("Lunedì", "07.12.2026", [("09:30", (0, 0, 0)), ("Riunione video", (0, 0, 0)), ("", (0, 0, 0)), ("10:30", (0, 0, 0)), ("Allenamento", (0, 0, 0))], [("Fisioterapia", (0.1, 0.3, 0.9))]),
        ("Martedì", "08.12.2026", [("10:00", (0, 0, 0)), ("Palestra Forza", (0, 0, 0))], []),
        ("Mercoledì", "09.12.2026", [("Giorno libero", (0.1, 0.6, 0.2))], []),
        ("Giovedì", "10.12.2026", [("11:00", (0, 0, 0)), ("Allenamento tattico", (0, 0, 0)), ("Ritrovo: 10:15", (0, 0, 0))], []),
        ("Venerdì", "11.12.2026", [("14:00", (0, 0, 0)), ("Conferenza stampa", (0.9, 0.45, 0.05))], []),
        ("Sabato", "12.12.2026", [], [("15:30", (0.85, 0.1, 0.1)), ("AC Ospite (C)", (0.85, 0.1, 0.1))]),
        ("Domenica", "13.12.2026", [("10:30", (0, 0, 0)), ("Scarico", (0, 0, 0))], []),
    ]
    raw = build_vector_plan_pdf("Programma Prima Squadra Settimana 50 - Stagione 2026/27", cols, draw_divider=True)
    parsed = pdf_parser.parse_plan_pdf(raw)

    assert parsed["monday"] == "2026-12-07"
    assert parsed["iso_week"] == 50
    assert parsed["season"] == "2026/27"

    by_day = {}
    for ev in parsed["events"]:
        by_day.setdefault(ev["date"], []).append(ev)

    assert by_day["2026-12-07"][0]["category"] == "team"
    assert by_day["2026-12-07"][1]["category"] == "training"
    assert by_day["2026-12-07"][2]["category"] == "individual"
    assert by_day["2026-12-09"][0]["category"] == "off"
    assert by_day["2026-12-10"][0]["meet"] == "10:15"
    assert by_day["2026-12-11"][0]["category"] == "club"
    assert by_day["2026-12-12"][0]["category"] == "match"


def test_generated_template_pdfs_parse_cleanly():
    from moebius import template_pdf

    templates = template_pdf.sample_templates()
    assert set(templates.keys()) == {
        "weekly_plan_template_en.pdf",
        "weekly_plan_template_it.pdf",
        "weekly_plan_template_de.pdf",
    }
    for name, raw in templates.items():
        parsed = pdf_parser.parse_plan_pdf(raw)
        assert parsed["monday"] == "2026-12-07", name
        assert parsed["iso_week"] == 50, name
        assert parsed["season"] == "2026/27", name
        assert parsed["warnings"] == [], f"{name} produced warnings: {parsed['warnings']}"
        assert len(parsed["events"]) >= 18, name

        thu = [e for e in parsed["events"] if e["date"] == "2026-12-10"]
        assert thu[0]["meet"] == "09:45", name
        assert any(e["category"] == "club" and e["half_day"] == "afternoon" for e in thu), name

        sat = [e for e in parsed["events"] if e["date"] == "2026-12-12"]
        assert any(e["category"] == "match" and e["meet"] == "13:45" for e in sat), name
        assert any(e["category"] == "u23" for e in sat), name


def test_rejects_non_pdf_bytes():
    with pytest.raises(pdf_parser.PlanParseError):
        pdf_parser.parse_plan_pdf(b"not a pdf image")
