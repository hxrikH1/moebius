"""Tests for Paddle Billing server-side fulfillment:
1. Raw-body `Paddle-Signature` verification via `paddle_billing.Notifications.Verifier`
   (non-2xx on failure, rejects API key misuse, rejects JSON-reformatted body).
2. Idempotent & out-of-order mirroring into `customers` and `subscriptions`,
   plus `subscription_grants_pro_access` (`active`, `trialing`, `past_due` grant access;
   `scheduled_change` cancel/pause does NOT revoke early; `paused` and `canceled` revoke).
3. Authenticated Customer Portal session minting (`POST /api/billing/portal` & `GET /account/portal`)
   resolving `customer_id` strictly server-side from session.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import time
from types import SimpleNamespace

from moebius import auth, billing, config, db, paddle_fulfillment

WEBHOOK_SECRET = "pdl_ntfset_01m9testwebhooksecretkey123456"


def _sign_raw_webhook(raw_bytes: bytes, secret: str = WEBHOOK_SECRET, ts: int | None = None) -> str:
    timestamp = int(ts if ts is not None else time.time())
    signed_payload = f"{timestamp}:".encode("utf-8") + raw_bytes
    h1 = hmac.new(secret.encode("utf-8"), signed_payload, hashlib.sha256).hexdigest()
    return f"ts={timestamp};h1={h1}"


def test_webhook_raw_signature_verification_and_non_2xx_errors(client, monkeypatch):
    monkeypatch.setenv("PADDLE_WEBHOOK_SECRET", WEBHOOK_SECRET)

    # Pretty-printed raw bytes (distinct from compact json.dumps) to prove raw bytes are verified
    raw_pretty = (
        b'{\n'
        b'  "event_id": "evt_01test",\n'
        b'  "event_type": "payout.paid",\n'
        b'  "occurred_at": "2026-12-13T15:00:00.000Z",\n'
        b'  "data": { "id": "pay_01" }\n'
        b'}'
    )
    sig_header = _sign_raw_webhook(raw_pretty)

    # 1. Valid raw payload succeeds WITHOUT needing browser `x-moebius` header, ignores unrelated event
    from fastapi.testclient import TestClient
    from moebius import main

    with TestClient(main.app, base_url="http://localhost") as webhook_client:
        ok_res = webhook_client.post(
            "/api/webhooks/paddle",
            content=raw_pretty,
            headers={"Paddle-Signature": sig_header, "Content-Type": "application/json"},
        )
        assert ok_res.status_code == 200
        assert ok_res.json() == {"received": True, "handled": False, "event_type": "payout.paid"}

        # 2. If body were parsed & re-serialized before verification, signature fails with 400 (non-2xx)
        reformatted = json.dumps(json.loads(raw_pretty.decode("utf-8"))).encode("utf-8")
        bad_body_res = webhook_client.post(
            "/api/webhooks/paddle",
            content=reformatted,
            headers={"Paddle-Signature": sig_header, "Content-Type": "application/json"},
        )
        assert bad_body_res.status_code == 400

        # 3. Missing signature returns 400 (non-2xx)
        missing_sig_res = webhook_client.post(
            "/api/webhooks/paddle",
            content=raw_pretty,
            headers={"Content-Type": "application/json"},
        )
        assert missing_sig_res.status_code == 400

        # 4. Misconfigured API key in PADDLE_WEBHOOK_SECRET returns 500 (non-2xx so Paddle retries)
        monkeypatch.setenv("PADDLE_WEBHOOK_SECRET", "pdl_sdbx_apikey_wrongsecretkind")
        misconf_res = webhook_client.post(
            "/api/webhooks/paddle",
            content=raw_pretty,
            headers={"Paddle-Signature": sig_header, "Content-Type": "application/json"},
        )
        assert misconf_res.status_code == 500


def test_out_of_order_idempotent_fulfillment_and_access_lifecycle(client, monkeypatch):
    monkeypatch.setenv("PADDLE_WEBHOOK_SECRET", WEBHOOK_SECRET)
    config.REQUIRE_LOCAL_AUTH = True

    uid = db.create_user("pro.athlete@komplexitaet.online", "Pro Athlete", auth.hash_password("strongpass123"))
    assert db.get_user_tier(uid) == "standard"

    def post_event(envelope: dict):
        raw = json.dumps(envelope).encode("utf-8")
        return client.post(
            "/api/webhooks/paddle",
            content=raw,
            headers={"Paddle-Signature": _sign_raw_webhook(raw), "Content-Type": "application/json"},
        )

    # 1. Out-of-order: `subscription.created` (trialing) arrives BEFORE `customer.created`
    sub_created = {
        "event_type": "subscription.created",
        "occurred_at": "2026-12-13T15:01:00Z",
        "data": {
            "id": "sub_01m9prosub001",
            "customer_id": "ctm_01m9procust001",
            "status": "trialing",
            "items": [
                {
                    "price": {
                        "id": "pri_01m9qxwdnmnxasr3r4n94rjqmq",
                        "product_id": "pro_01m9qxwcreddsxgpxvw2y1yhk0",
                    }
                }
            ],
            "scheduled_change": None,
        },
    }
    r1 = post_event(sub_created)
    assert r1.status_code == 200
    assert r1.json()["grants_pro_access"] is True

    # Duplicate delivery of `subscription.created` is 100% idempotent
    r1_dup = post_event(sub_created)
    assert r1_dup.status_code == 200
    assert len(db.list_subscriptions_for_customer("ctm_01m9procust001")) == 1

    # 2. `customer.created` arrives second and links `pro.athlete@komplexitaet.online` -> Pro access granted!
    cust_created = {
        "event_type": "customer.created",
        "occurred_at": "2026-12-13T15:01:02Z",
        "data": {
            "id": "ctm_01m9procust001",
            "email": "pro.athlete@komplexitaet.online",
        },
    }
    r2 = post_event(cust_created)
    assert r2.status_code == 200
    assert db.get_customer("ctm_01m9procust001")["email"] == "pro.athlete@komplexitaet.online"
    assert db.get_user_tier(uid) == "pro"

    # 3. `transaction.completed` records transaction ID cleanly
    txn_completed = {
        "event_type": "transaction.completed",
        "occurred_at": "2026-12-13T15:01:05Z",
        "data": {
            "id": "txn_01m9protxn000000000001",
            "customer_id": "ctm_01m9procust001",
            "subscription_id": "sub_01m9prosub001",
        },
    }
    assert post_event(txn_completed).status_code == 200
    assert db.get_user_by_id(uid)["paddle_transaction_id"] == "txn_01m9protxn000000000001"

    # 4. `subscription.updated` to `active` WITH `scheduled_change` to cancel at period end:
    #    MUST NOT revoke access!
    sub_sched_cancel = {
        "event_type": "subscription.updated",
        "occurred_at": "2026-12-20T15:01:00Z",
        "data": {
            "id": "sub_01m9prosub001",
            "customer_id": "ctm_01m9procust001",
            "status": "active",
            "items": [
                {
                    "price": {
                        "id": "pri_01m9qxwdnmnxasr3r4n94rjqmq",
                        "product_id": "pro_01m9qxwcreddsxgpxvw2y1yhk0",
                    }
                }
            ],
            "scheduled_change": {
                "action": "cancel",
                "effective_at": "2027-12-20T15:01:00Z",
            },
        },
    }
    r_sched = post_event(sub_sched_cancel)
    assert r_sched.status_code == 200
    mirrored = db.get_subscription("sub_01m9prosub001")
    assert mirrored["scheduled_change_action"] == "cancel"
    assert billing.subscription_grants_pro_access(mirrored) is True
    assert db.get_user_tier(uid) == "pro"

    # 5. `past_due` keeps Pro access during payment retry grace period
    sub_past_due = {
        "event_type": "subscription.updated",
        "occurred_at": "2026-12-22T10:00:00Z",
        "data": {
            **sub_sched_cancel["data"],
            "status": "past_due",
        },
    }
    assert post_event(sub_past_due).status_code == 200
    assert db.get_user_tier(uid) == "pro"

    # 6. `subscription.canceled` transitions status to `canceled` -> revokes Pro access
    sub_canceled = {
        "event_type": "subscription.canceled",
        "occurred_at": "2027-01-05T10:00:00Z",
        "data": {
            **sub_sched_cancel["data"],
            "status": "canceled",
            "scheduled_change": None,
        },
    }
    assert post_event(sub_canceled).status_code == 200
    assert db.get_user_tier(uid) == "standard"

    # 7. Stale out-of-order older `active` event arriving late MUST NOT re-activate canceled subscription
    stale_active = {
        "event_type": "subscription.updated",
        "occurred_at": "2026-12-25T10:00:00Z",
        "data": {
            **sub_sched_cancel["data"],
            "status": "active",
        },
    }
    assert post_event(stale_active).status_code == 200
    assert db.get_subscription("sub_01m9prosub001")["status"] == "canceled"
    assert db.get_user_tier(uid) == "standard"


def test_authenticated_customer_portal_session_minting(client, monkeypatch):
    config.REQUIRE_LOCAL_AUTH = True

    # 1. Unauthenticated callers are rejected FIRST with 401
    assert client.post("/api/billing/portal", json={"customer_id": "ctm_attacker"}).status_code == 401
    assert client.get("/account/portal", follow_redirects=False).status_code == 401
    assert client.get("/api/account/billing").status_code == 401

    # 2. Register & sign in user, mirror their customer & subscription
    reg = client.post(
        "/api/auth/register",
        json={"username": "portal.user@komplexitaet.online", "password": "securepassword99"},
    )
    assert reg.status_code == 200

    db.upsert_customer("ctm_01realserverid", "portal.user@komplexitaet.online", event_at="2026-12-13T16:00:00Z")
    db.upsert_subscription(
        subscription_id="sub_01realsubid",
        customer_id="ctm_01realserverid",
        status="active",
        price_id="pri_01m9qxwd57dsbptvasnt80kbbn",
        product_id="pro_01m9qxwcreddsxgpxvw2y1yhk0",
        event_at="2026-12-13T16:00:01Z",
    )

    captured = {}

    class FakePortalClient:
        class customer_portal_sessions:
            @staticmethod
            def create(customer_id, operation):
                captured["customer_id"] = customer_id
                captured["subscription_ids"] = getattr(operation, "subscription_ids", [])
                return SimpleNamespace(
                    id="cpls_01mocksession",
                    urls=SimpleNamespace(
                        general=SimpleNamespace(
                            overview="https://sandbox-customer-portal.paddle.com/cpl_01mock/overview?token=tok_123"
                        )
                    ),
                )

    monkeypatch.setattr(paddle_fulfillment, "build_paddle_sdk_client", lambda: FakePortalClient())

    # 3. Attempt to pass a spoofed `customer_id` from client — server ignores it and uses `ctm_01realserverid`
    portal_res = client.post("/api/billing/portal", json={"customer_id": "ctm_spoofed_other_user"})
    assert portal_res.status_code == 200
    assert portal_res.json()["url"].startswith("https://sandbox-customer-portal.paddle.com/")
    assert captured["customer_id"] == "ctm_01realserverid"
    assert captured["subscription_ids"] == ["sub_01realsubid"]

    # 4. Direct GET /account/portal issues 303 redirect to Paddle-hosted portal
    redir_res = client.get("/account/portal", follow_redirects=False)
    assert redir_res.status_code == 303
    assert redir_res.headers["location"].startswith("https://sandbox-customer-portal.paddle.com/")

    # 5. Account billing overview returns mirrored subscription state
    acct_info = client.get("/api/account/billing").json()
    assert acct_info["tier"] == "pro"
    assert acct_info["has_paddle_customer"] is True
    assert acct_info["subscriptions"][0]["subscription_id"] == "sub_01realsubid"

    # 6. Paddle Retain `pwCustomer`: `/api/billing/config` returns `paddleCustomerId: 'ctm_...'` when signed in
    monkeypatch.setenv("PADDLE_ENV", "production")
    monkeypatch.setenv("PADDLE_CLIENT_TOKEN", "live_01testclienttoken123456789")
    rt_cfg = client.get("/api/billing/config").json()
    assert rt_cfg["environment"] == "production"
    assert rt_cfg["paddleCustomerId"] == "ctm_01realserverid"


def test_dynamic_paddle_webhook_ip_allowlist_and_live_migration(client, monkeypatch, tmp_path):
    from moebius import paddle_catalog

    paddle_fulfillment.clear_webhook_ip_cache()

    fake_ips_payload = {
        "data": {
            "ipv4_cidrs": [
                "34.237.3.244/32",
                "34.195.105.136/32",
            ]
        }
    }
    monkeypatch.setattr(paddle_fulfillment, "_default_ips_fetcher", lambda url: fake_ips_payload)
    monkeypatch.setenv("PADDLE_ENV", "production")
    monkeypatch.setenv("PADDLE_CLIENT_TOKEN", "live_01testclienttoken123456789")
    monkeypatch.setenv("PADDLE_WEBHOOK_SECRET", WEBHOOK_SECRET)
    monkeypatch.setenv("MOEBIUS_ENFORCE_WEBHOOK_IPS", "1")

    raw = json.dumps(
        {
            "event_type": "customer.created",
            "occurred_at": "2026-12-13T17:00:00Z",
            "data": {"id": "ctm_01liveallow", "email": "live@komplexitaet.online"},
        }
    ).encode("utf-8")
    sig = _sign_raw_webhook(raw)

    # Non-Paddle source IP rejected with 403
    blocked = client.post(
        "/api/webhooks/paddle",
        content=raw,
        headers={
            "Paddle-Signature": sig,
            "Fly-Client-IP": "203.0.113.42",
            "Content-Type": "application/json",
        },
    )
    assert blocked.status_code == 403

    # Official Paddle `/ips` CIDR IP accepted with 200
    allowed = client.post(
        "/api/webhooks/paddle",
        content=raw,
        headers={
            "Paddle-Signature": sig,
            "Fly-Client-IP": "34.237.3.244",
            "Content-Type": "application/json",
        },
    )
    assert allowed.status_code == 200
    assert db.get_customer("ctm_01liveallow")["email"] == "live@komplexitaet.online"

    # Test Sandbox -> Live catalog migration + codebase ID replacement
    sbx_data = {
        "products": [
            {"id": "pro_sbx_std", "name": "möbius Standard", "tax_category": "standard", "description": "Free", "custom_data": {"moebius_plan_key": "standard"}},
            {"id": "pro_sbx_junk", "name": "Temp Test Junk", "tax_category": "standard", "description": "Skip me", "custom_data": {}},
            {"id": "pro_sbx_pro", "name": "möbius Pro", "tax_category": "standard", "description": "Pro", "custom_data": {"moebius_plan_key": "pro"}},
        ],
        "prices": {
            "pro_sbx_std": [{"id": "pri_sbx_std_m", "name": "Standard Monthly", "description": "Free", "unit_price": {"amount": "0", "currency_code": "EUR"}, "custom_data": {"moebius_price_key": "standard_monthly"}}],
            "pro_sbx_pro": [{"id": "pri_sbx_pro_m", "name": "Pro Monthly", "description": "Pro", "unit_price": {"amount": "500", "currency_code": "EUR"}, "trial_period": {"interval": "day", "frequency": 7, "requires_payment_method": True}, "custom_data": {"moebius_price_key": "pro_monthly"}}],
        },
    }
    live_created_prods = []
    live_created_prices = []

    def sbx_transport(method, url, key, payload=None):
        if "/products" in url:
            return 200, {"data": sbx_data["products"]}
        if "/prices" in url:
            pid = url.split("product_id=")[1].split("&")[0]
            return 200, {"data": sbx_data["prices"].get(pid, [])}
        if "/discounts" in url:
            return 200, {"data": []}
        raise AssertionError(url)

    def live_transport(method, url, key, payload=None):
        if method == "GET":
            return 200, {"data": []}
        if method == "POST" and url.endswith("/products"):
            rec = dict(payload, id=f"pro_live_{len(live_created_prods) + 1}")
            live_created_prods.append(rec)
            return 201, {"data": rec}
        if method == "POST" and url.endswith("/prices"):
            rec = dict(payload, id=f"pri_live_{len(live_created_prices) + 1}")
            live_created_prices.append(rec)
            return 201, {"data": rec}
        raise AssertionError(url)

    src = paddle_catalog.PaddleApiClient("pdl_sdbx_apikey_mock", paddle_catalog.SANDBOX_API_BASE, sbx_transport)
    dst = paddle_catalog.PaddleApiClient("pdl_live_apikey_mock", paddle_catalog.LIVE_API_BASE, live_transport)
    mig = paddle_catalog.migrate_catalog_between_clients(src, dst)

    # Junk product skipped; Standard & Pro migrated cleanly
    assert "pro_sbx_junk" not in mig["id_mapping"]
    assert mig["id_mapping"]["pro_sbx_std"] == "pro_live_1"
    assert mig["id_mapping"]["pro_sbx_pro"] == "pro_live_2"
    assert mig["id_mapping"]["pri_sbx_pro_m"] == "pri_live_2"

    sample_tiers = tmp_path / "tiers.js"
    sample_tiers.write_text('month: "pri_sbx_pro_m"', encoding="utf-8")
    paddle_catalog.replace_catalog_ids_across_codebase(mig["id_mapping"], [str(sample_tiers)])
    assert 'month: "pri_live_2"' in sample_tiers.read_text(encoding="utf-8")

