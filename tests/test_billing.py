"""Tests for möbius Standard vs. Pro entitlements, Paddle Billing v2 HMAC verification,
custom PDF template profiles, and Pro batch/VALARM .ics calendar export."""

from __future__ import annotations

import hashlib
import hmac

from moebius import billing, db
from tests.conftest import build_vector_plan_pdf


def test_tier_feature_matrix():
    assert billing.normalize_tier(None) == "standard"
    assert billing.normalize_tier("PRO") == "pro"
    assert billing.normalize_tier("unknown") == "standard"

    for feat in ("multi_week_load_chart", "custom_pdf_profiles", "batch_ics_export"):
        assert billing.has_feature("standard", feat) is False
        assert billing.has_feature("pro", feat) is True

    # Non-Pro core features remain available to everyone
    assert billing.has_feature("standard", "weekly_pdf_parse") is True


def test_paddle_v2_webhook_signature_verification():
    secret = "pdl_ntfset_01h8testsecretkey"
    raw_body = b'{"event_type":"transaction.completed","data":{"id":"txn_01h8xyz1234567890abcdef"}}'
    ts = 1765550000
    digest = hmac.new(
        secret.encode("utf-8"),
        f"{ts}:".encode("utf-8") + raw_body,
        hashlib.sha256,
    ).hexdigest()
    header = f"ts={ts};h1={digest}"

    assert billing.verify_paddle_webhook_signature(raw_body, header, secret, now_ts=ts + 15) is True
    # Tampered payload rejected
    assert billing.verify_paddle_webhook_signature(raw_body + b" ", header, secret, now_ts=ts + 15) is False
    # Wrong secret rejected
    assert billing.verify_paddle_webhook_signature(raw_body, header, "wrong_secret", now_ts=ts + 15) is False
    # Replay outside 300s window rejected
    assert billing.verify_paddle_webhook_signature(raw_body, header, secret, now_ts=ts + 600) is False


def test_apply_pdf_profile_rules_and_auto_mute():
    events = [
        {"title": "Cryo Chamber Session", "category": "club", "hidden": False},
        {"title": "U17 Academy Optional", "category": "training", "hidden": False},
    ]
    profile = {
        "id": "prof_1",
        "name": "First Team",
        "training_duration": 105,
        "rules": [{"keyword": "cryo", "category": "medical"}],
        "auto_mute": ["u17"],
    }
    billing.apply_pdf_profile(events, profile)
    assert events[0]["category"] == "individual"
    assert events[0]["hidden"] is False
    assert events[1]["hidden"] is True


def test_api_standard_vs_pro_gating(client):
    uid = 1
    state_std = client.get("/api/state").json()
    assert state_std["tier"] == "standard"

    # Create a club event and a personal event in the active week
    cols = [
        ("Monday", "07.12.2026", [("10:00", (0, 0, 0)), ("Cryo Recovery", (0, 0, 0))], []),
        ("Tuesday", "08.12.2026", [("10:30", (0, 0, 0)), ("U17 Media Briefing", (0, 0, 0))], []),
        ("Wednesday", "09.12.2026", [("Day Off", (0, 0, 0))], []),
        ("Thursday", "10.12.2026", [("11:00", (0, 0, 0)), ("Tactical Session", (0, 0, 0))], []),
        ("Friday", "11.12.2026", [("14:00", (0, 0, 0)), ("Final Training", (0, 0, 0))], []),
        ("Saturday", "12.12.2026", [("15:30", (0.85, 0.1, 0.1)), ("City FC (H)", (0.85, 0.1, 0.1))], []),
        ("Sunday", "13.12.2026", [("10:00", (0, 0, 0)), ("Recovery", (0, 0, 0))], []),
    ]
    pdf_bytes = build_vector_plan_pdf("Schedule CW 50 Season 2026/27", cols)

    # Standard tier can export single week without filters/alarms, but 403s on Pro batch params
    ok_std_ics = client.get("/api/calendar.ics")
    assert ok_std_ics.status_code == 200
    assert "BEGIN:VALARM" not in ok_std_ics.text

    assert client.get("/api/calendar.ics?scope=4weeks").status_code == 403
    assert client.get("/api/calendar.ics?category_filter=club").status_code == 403
    assert client.get("/api/calendar.ics?alarm=15").status_code == 403

    # Upgrade user to Pro and configure a custom PDF profile
    db.set_user_tier(uid, "pro", paddle_transaction_id="txn_01h8xyz1234567890abcdef")
    state_pro = client.get("/api/state").json()
    assert state_pro["tier"] == "pro"

    settings = state_pro["settings"]
    settings["active_pdf_profile"] = "prof_club1"
    settings["pdf_profiles"] = [
        {
            "id": "prof_club1",
            "name": "Club Custom",
            "training_duration": 105,
            "rules": [{"keyword": "cryo", "category": "medical"}],
            "auto_mute": ["u17"],
        }
    ]
    res_set = client.put("/api/settings", json=settings)
    assert res_set.status_code == 200

    # Parse PDF under Pro custom profile
    parsed = client.post(
        "/api/plan/parse",
        files={"file": ("cw50.pdf", pdf_bytes, "application/pdf")},
    ).json()
    cryo_ev = next(e for e in parsed["events"] if "Cryo" in e["title"])
    u17_ev = next(e for e in parsed["events"] if "U17" in e["title"])
    assert cryo_ev["category"] == "individual"
    assert u17_ev["hidden"] is True

    commit_res = client.post(
        "/api/plan/commit",
        json={
            "monday": parsed["monday"],
            "season": parsed["season"],
            "filename": "cw50.pdf",
            "events": parsed["events"],
        },
    )
    assert commit_res.status_code == 200

    # Pro batch .ics export with category_filter=club and 15-min VALARM succeeds
    pro_ics = client.get("/api/calendar.ics?scope=all&category_filter=club&alarm=15")
    assert pro_ics.status_code == 200
    assert "BEGIN:VALARM" in pro_ics.text
    assert "TRIGGER:-PT15M" in pro_ics.text
    assert "Cryo Recovery" in pro_ics.text
