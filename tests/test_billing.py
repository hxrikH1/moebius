"""Tests for möbius Standard vs. Pro entitlements, Paddle Billing v2 HMAC verification,
custom PDF template profiles, and Pro batch/VALARM .ics calendar export."""

from __future__ import annotations

import hashlib
import hmac

from moebius import billing, db, paddle_catalog
from tests.conftest import build_vector_plan_pdf


def test_paddle_catalog_spec_savings_and_idempotent_provisioning(tmp_path):
    # Verify all amounts are lowest-denomination integer strings ("500", "5000", "0", etc.)
    for prod in paddle_catalog.CATALOG_SPEC:
        for pr in prod["prices"]:
            amt = pr["unit_price"]["amount"]
            assert isinstance(amt, str) and amt.isdigit()
            for ov in pr["unit_price_overrides"]:
                ov_amt = ov["unit_price"]["amount"]
                assert isinstance(ov_amt, str) and ov_amt.isdigit()

    savings = {row["currency"]: row for row in paddle_catalog.compute_annual_savings()}
    assert savings["EUR"]["saved_cents"] == 1000  # EUR 10.00 saved
    assert savings["GBP"]["saved_cents"] == 900   # GBP 9.00 saved
    assert savings["USD"]["saved_cents"] == 1100  # USD 11.00 saved
    assert savings["AUD"]["saved_cents"] == 1700  # AUD 17.00 saved

    # Mock Paddle Billing v1 Sandbox API transport and verify idempotency
    store_products = []
    store_prices = []

    def fake_transport(method, url, api_key, payload=None):
        assert api_key == "pdl_sdbx_apikey_mock"
        if method == "GET" and "/products" in url:
            return 200, {"data": list(store_products)}
        if method == "GET" and "/prices" in url:
            pid = url.split("product_id=")[1].split("&")[0]
            return 200, {"data": [p for p in store_prices if p["product_id"] == pid]}
        if method == "POST" and url.endswith("/products"):
            rec = dict(payload, id=f"pro_01mock{len(store_products) + 1:02d}")
            store_products.append(rec)
            return 201, {"data": rec}
        if method == "POST" and url.endswith("/prices"):
            rec = dict(payload, id=f"pri_01mock{len(store_prices) + 1:02d}")
            store_prices.append(rec)
            return 201, {"data": rec}
        raise AssertionError(f"Unexpected request: {method} {url}")

    client = paddle_catalog.PaddleSandboxClient(
        api_key="pdl_sdbx_apikey_mock",
        transport=fake_transport,
    )
    first_run = paddle_catalog.provision_catalog(client)
    assert len(first_run["products"]) == 2
    assert len(store_products) == 2
    assert len(store_prices) == 4  # Standard (monthly+annual) + Pro (monthly+annual)

    # Verify Pro trials are 7 days
    pro_out = next(p for p in first_run["products"] if p["key"] == "pro")
    for pr in pro_out["prices"]:
        assert pr["trial_period"] == {"interval": "day", "frequency": 7}

    # Second run must be 100% idempotent (zero new products or prices created)
    second_run = paddle_catalog.provision_catalog(client)
    assert len(store_products) == 2
    assert len(store_prices) == 4
    assert second_run["price_ids"] == first_run["price_ids"]

    # Verify sync_price_ids_to_billing_js updates proMonthlyPriceId & proAnnualPriceId
    sample_js = tmp_path / "billing.js"
    sample_js.write_text(
        'proMonthlyPriceId: "",\nproAnnualPriceId: "",\nproPriceId: ""\n',
        encoding="utf-8",
    )
    paddle_catalog.sync_price_ids_to_billing_js(first_run["price_ids"], str(sample_js))
    updated = sample_js.read_text(encoding="utf-8")
    assert first_run["price_ids"]["pro_monthly"] in updated
    assert first_run["price_ids"]["pro_annual"] in updated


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


def test_fail_loudly_paddle_env_and_country_header_detection(client, monkeypatch, tmp_path):
    from moebius import auth, config

    # 1. Server-side country header detection
    assert billing.detect_country_from_headers({}) is None
    assert billing.detect_country_from_headers({"x-vercel-ip-country": "gb"}) == "GB"
    assert billing.detect_country_from_headers({"cf-ipcountry": "US"}) == "US"
    # Sentinels must NEVER be passed to Paddle as country codes
    assert billing.detect_country_from_headers({"x-vercel-ip-country": "OTHERS"}) is None
    assert billing.detect_country_from_headers({"cf-ipcountry": "XX"}) is None
    assert billing.detect_country_from_headers({"cf-ipcountry": "T1"}) is None

    # 2. Fail loudly when PADDLE_ENV or PADDLE_CLIENT_TOKEN is unset or mismatched
    empty_env = tmp_path / "empty.env"
    empty_env.write_text("", encoding="utf-8")
    monkeypatch.delenv("PADDLE_ENV", raising=False)
    monkeypatch.delenv("PADDLE_CLIENT_TOKEN", raising=False)

    import pytest
    with pytest.raises(RuntimeError, match="PADDLE_ENV is not set"):
        config.get_paddle_client_config(str(empty_env))

    monkeypatch.setenv("PADDLE_ENV", "sandbox")
    with pytest.raises(RuntimeError, match="PADDLE_CLIENT_TOKEN is not set"):
        config.get_paddle_client_config(str(empty_env))

    # Mismatched live_ token in sandbox or server pdl_ secret must fail loudly
    monkeypatch.setenv("PADDLE_CLIENT_TOKEN", "live_wrong_env_token")
    with pytest.raises(RuntimeError, match="must start with 'test_'"):
        config.get_paddle_client_config(str(empty_env))

    monkeypatch.setenv("PADDLE_CLIENT_TOKEN", "pdl_sdbx_apikey_secret")
    with pytest.raises(RuntimeError, match="Refusing to expose a secret server-side API key"):
        config.get_paddle_client_config(str(empty_env))

    # Valid sandbox configuration succeeds and /pricing + /welcome render cleanly
    monkeypatch.setenv("PADDLE_ENV", "sandbox")
    monkeypatch.setenv("PADDLE_CLIENT_TOKEN", "test_6f5fe2b208786ebca39536996f9")

    res_no_country = client.get("/api/billing/config")
    assert res_no_country.status_code == 200
    assert res_no_country.json()["countryCode"] is None
    assert res_no_country.json()["environment"] == "sandbox"

    res_gb = client.get("/api/billing/config", headers={"x-vercel-ip-country": "GB"})
    assert res_gb.status_code == 200
    assert res_gb.json()["countryCode"] == "GB"

    res_others = client.get("/api/billing/config", headers={"x-vercel-ip-country": "OTHERS"})
    assert res_others.json()["countryCode"] is None

    assert client.get("/pricing").status_code == 200
    assert client.get("/welcome?plan=pro").status_code == 200

    # Signed-in user email prefill
    config.REQUIRE_LOCAL_AUTH = True
    db.create_user("athlete@komplexitaet.online", "Athlete", auth.hash_password("secret1234"))
    login_res = client.post(
        "/api/auth/login",
        json={"username": "athlete@komplexitaet.online", "password": "secret1234"},
    )
    assert login_res.status_code == 200
    cfg_logged_in = client.get("/api/billing/config").json()
    assert cfg_logged_in["customerEmail"] == "athlete@komplexitaet.online"


def test_public_legal_and_contact_routes(client, monkeypatch):
    monkeypatch.setenv("PADDLE_ENV", "production")
    monkeypatch.setenv("PADDLE_CLIENT_TOKEN", "live_65373522d4213603150efd218a5")

    for route in ("/terms", "/terms/", "/privacy", "/privacy/", "/refund", "/refund/"):
        res = client.get(route)
        assert res.status_code == 200, f"{route} returned {res.status_code}"
        assert "REHFORM" in res.text
        assert "mailto:contact@rehform.pro" in res.text

    for page_route in ("/", "/pricing"):
        res = client.get(page_route)
        assert res.status_code == 200
        assert "REHFORM" in res.text
        assert "mailto:contact@rehform.pro" in res.text
        assert "/terms" in res.text
        assert "/privacy" in res.text
        assert "/refund" in res.text


