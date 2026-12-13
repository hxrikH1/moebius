"""End-to-end API, local-only boundary, local notification queue, iCal, and session tests."""

from datetime import datetime
from fastapi.testclient import TestClient

from moebius import auth, config, db, main, scheduler
from tests.conftest import build_vector_plan_pdf


def test_asset_hash_injection_and_security_headers(client):
    res = client.get("/")
    assert res.status_code == 200
    assert "__ASSET_VERSION__" not in res.text
    assert "/static/app.js?v=" in res.text
    assert "Content-Security-Policy" in res.headers

    sw = client.get("/sw.js")
    assert sw.status_code == 200
    assert "__ASSET_VERSION__" not in sw.text
    assert "moebius-" in sw.text


def test_non_local_host_rejected_by_middleware():
    with TestClient(main.app, headers={"x-moebius": "1"}, base_url="https://remote.example.com") as remote_client:
        res = remote_client.get("/api/health")
        assert res.status_code == 403
        assert "local-only" in res.json()["error"]


def test_csrf_header_required_for_mutations():
    with TestClient(main.app, base_url="http://localhost") as raw_client:
        blocked = raw_client.post("/api/todos", json={"text": "Blocked"})
        assert blocked.status_code == 403


def test_full_pdf_upload_commit_state_and_ics_export(client):
    cols = [
        ("Monday", "07.12.2026", [("09:30", (0, 0, 0)), ("Activation", (0, 0, 0)), ("", (0, 0, 0)), ("10:00", (0, 0, 0)), ("Pitch Training", (0, 0, 0))], []),
        ("Tuesday", "08.12.2026", [("10:30", (0, 0, 0)), ("Gym Strength", (0, 0, 0))], []),
        ("Wednesday", "09.12.2026", [("Day Off", (0, 0, 0))], []),
        ("Thursday", "10.12.2026", [("11:00", (0, 0, 0)), ("Tactical Session", (0, 0, 0))], []),
        ("Friday", "11.12.2026", [("14:00", (0, 0, 0)), ("Final Training", (0, 0, 0))], []),
        ("Saturday", "12.12.2026", [("15:30", (0.85, 0.1, 0.1)), ("City FC (H)", (0.85, 0.1, 0.1))], []),
        ("Sunday", "13.12.2026", [("10:00", (0, 0, 0)), ("Recovery", (0, 0, 0))], []),
    ]
    pdf_bytes = build_vector_plan_pdf("Schedule CW 50 Season 2026/27", cols)

    parsed = client.post(
        "/api/plan/parse",
        files={"file": ("cw50.pdf", pdf_bytes, "application/pdf")},
    )
    assert parsed.status_code == 200
    draft = parsed.json()
    assert draft["monday"] == "2026-12-07"

    commit = client.post(
        "/api/plan/commit",
        json={
            "monday": draft["monday"],
            "season": draft["season"],
            "filename": draft["filename"],
            "events": draft["events"],
        },
    )
    assert commit.status_code == 200
    assert commit.json()["saved"] >= 7

    state = client.get("/api/state").json()
    assert state["storage"]["mode"] == "local"
    mon_blocks = state["blocks"]["2026-12-07"]
    assert len(mon_blocks) == 1
    assert mon_blocks[0]["count"] == 2
    assert mon_blocks[0]["display_title"] == "Pitch Training"

    ics = client.get("/api/calendar.ics")
    assert ics.status_code == 200
    assert "BEGIN:VCALENDAR" in ics.text
    assert "SUMMARY:Pitch Training" in ics.text


def test_local_notifications_queue_and_scheduler_tick(client):
    # Manual test notification
    queued = client.post("/api/notifications/test")
    assert queued.status_code == 200

    polled = client.get("/api/notifications/pending").json()
    assert len(polled["notifications"]) == 1
    assert "Team Check-in" in polled["notifications"][0]["title"]

    # Second poll returns empty (already marked delivered)
    assert client.get("/api/notifications/pending").json()["notifications"] == []

    # Scheduler tick enqueues upcoming local reminder with zero network calls
    client.post(
        "/api/events",
        json={"date": "2026-12-07", "start": "10:00", "end": "11:00", "title": "Local Run"},
    )
    fired = scheduler.run_tick(now=datetime(2026, 12, 7, 9, 50))
    assert len(fired) == 1
    assert "In 10 min: Local Run" in fired[0][0]


def test_chat_recurring_series_and_undo(client):
    res = client.post("/api/chat", json={"text": "Every Tuesday 19:00 to 20:00 yoga"})
    assert res.status_code == 200
    body = res.json()
    assert len(body["events"]) == 4
    assert body["undo"]["kind"] == "series"

    del_res = client.delete(f"/api/events/series/{body['undo']['id']}")
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] == 4


def test_per_user_token_version_session_revocation():
    """Verify resetting a local user's password revokes their active session immediately."""
    config.REQUIRE_LOCAL_AUTH = True
    try:
        uid = db.create_user("mirko", "Mirko", auth.hash_password("initial-secret-1"))
        with TestClient(main.app, headers={"x-moebius": "1"}, base_url="http://localhost") as c:
            assert c.get("/api/state").status_code == 401

            login = c.post("/api/auth/login", json={"username": "mirko", "password": "initial-secret-1"})
            assert login.status_code == 200
            assert c.get("/api/state").status_code == 200

            db.update_user_password(uid, auth.hash_password("new-secret-2"))
            assert c.get("/api/state").status_code == 401
    finally:
        config.REQUIRE_LOCAL_AUTH = False
