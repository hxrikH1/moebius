"""Server-side Paddle Billing fulfillment, webhook verification, and Customer Portal session minting.

Implements:
1. Raw-body `Paddle-Signature` verification via the official `paddle_billing.Notifications.Verifier`
   using `PADDLE_WEBHOOK_SECRET` (never the API key, never pre-parsed JSON).
2. Idempotent, out-of-order-safe handlers for:
   - `customer.created`, `customer.updated`
   - `subscription.created`, `subscription.updated`, `subscription.canceled`
     (plus lifecycle status events `subscription.activated`, `subscription.trialing`,
      `subscription.past_due`, `subscription.paused`, `subscription.resumed`)
   - `transaction.completed`
   Safely ignores all other event types.
3. Server-side Customer Portal session minting (`mint_customer_portal_session`) via the official
   `paddle_billing.Client`, resolving `customer_id` strictly from authenticated server state.
"""

from __future__ import annotations

import ipaddress
import json
import logging
import time
import urllib.request
from typing import Any, Callable, Dict, List, Mapping, Optional, Tuple

from paddle_billing import Client, Environment, Options
from paddle_billing.Notifications import Secret, Verifier
from paddle_billing.Resources.CustomerPortalSessions.Operations import CreateCustomerPortalSession

from . import billing, config, db

log = logging.getLogger("moebius.paddle_fulfillment")

CUSTOMER_EVENTS = {
    "customer.created",
    "customer.updated",
}

SUBSCRIPTION_EVENTS = {
    "subscription.created",
    "subscription.updated",
    "subscription.canceled",
    "subscription.activated",
    "subscription.trialing",
    "subscription.past_due",
    "subscription.paused",
    "subscription.resumed",
}

TRANSACTION_EVENTS = {
    "transaction.completed",
}

PADDLE_IPS_ENDPOINTS = {
    "production": "https://api.paddle.com/ips",
    "sandbox": "https://sandbox-api.paddle.com/ips",
}
_webhook_ip_cache: Dict[str, Tuple[float, List[Any]]] = {}


def _default_ips_fetcher(url: str) -> Dict[str, Any]:
    req = urllib.request.Request(
        url,
        headers={"Accept": "application/json", "User-Agent": "moebius-paddle-ip-allowlist/1.0"},
        method="GET",
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.loads(resp.read().decode("utf-8"))


def clear_webhook_ip_cache() -> None:
    _webhook_ip_cache.clear()


def fetch_paddle_webhook_networks(
    environment: str = "production",
    fetcher: Optional[Callable[[str], Dict[str, Any]]] = None,
    ttl_seconds: int = 3600,
) -> List[Any]:
    """Fetch Paddle's current live (or sandbox) webhook source CIDRs dynamically from `/ips`.

    Never hard-codes IP addresses — `https://api.paddle.com/ips` (`data.ipv4_cidrs`) is the
    authoritative source of truth, cached in memory for `ttl_seconds`.
    """
    env_key = "sandbox" if (environment or "").strip().lower() == "sandbox" else "production"
    now = time.time()
    cached = _webhook_ip_cache.get(env_key)
    if cached and (now - cached[0]) < ttl_seconds:
        return cached[1]

    url = PADDLE_IPS_ENDPOINTS[env_key]
    fetch_fn = fetcher or _default_ips_fetcher
    try:
        body = fetch_fn(url)
        data = (body.get("data") or {}) if isinstance(body, dict) else {}
        cidrs = list(data.get("ipv4_cidrs") or []) + list(data.get("ipv6_cidrs") or [])
        networks = [ipaddress.ip_network(str(c).strip(), strict=False) for c in cidrs if str(c).strip()]
        if networks:
            _webhook_ip_cache[env_key] = (now, networks)
            return networks
    except Exception as exc:
        log.warning("Failed refreshing Paddle webhook IPs from %s: %s", url, exc)
        if cached:
            return cached[1]
    return []


def is_allowed_paddle_webhook_ip(
    client_ip: Optional[str],
    environment: Optional[str] = None,
    fetcher: Optional[Callable[[str], Dict[str, Any]]] = None,
) -> bool:
    """Return True iff `client_ip` belongs to Paddle's dynamically fetched `/ips` CIDR list."""
    if not client_ip:
        return False
    try:
        addr = ipaddress.ip_address(client_ip.strip())
    except ValueError:
        return False

    if environment is None:
        try:
            environment = config.get_paddle_client_config()["environment"]
        except RuntimeError:
            environment = "production"

    networks = fetch_paddle_webhook_networks(environment=environment, fetcher=fetcher)
    return any(addr in net for net in networks)


class WebhookVerificationError(Exception):
    """Raised when a Paddle webhook fails `Paddle-Signature` verification."""


class WebhookConfigError(Exception):
    """Raised when server-side webhook signing secret is missing or misconfigured."""


class _RawPaddleWebhookRequest:
    """Adapter presenting raw unparsed bytes and headers to `paddle_billing.Notifications.Verifier`."""

    def __init__(self, raw_body: bytes, headers: Mapping[str, str]):
        if not isinstance(raw_body, (bytes, bytearray)):
            raise TypeError("raw_body must be raw bytes, not pre-parsed JSON.")
        self.body = bytes(raw_body)
        # Normalize header lookup case-insensitively (`Paddle-Signature` vs `paddle-signature`)
        sig = None
        for k, v in headers.items():
            if k.lower() == "paddle-signature":
                sig = v
                break
        self.headers = {"Paddle-Signature": sig} if sig else {}


def verify_and_unmarshal_webhook(
    raw_body: bytes,
    headers: Mapping[str, str],
    webhook_secret: Optional[str] = None,
    maximum_variance: int = 300,
) -> Dict[str, Any]:
    """Verify raw bytes against `Paddle-Signature` with the Paddle SDK before parsing JSON."""
    if not isinstance(raw_body, (bytes, bytearray)) or not raw_body:
        raise WebhookVerificationError("Empty or non-bytes webhook payload.")

    try:
        secret_val = webhook_secret if webhook_secret is not None else config.get_paddle_webhook_secret()
    except RuntimeError as exc:
        raise WebhookConfigError(str(exc)) from exc

    adapter = _RawPaddleWebhookRequest(raw_body=bytes(raw_body), headers=headers)
    try:
        verified = Verifier(maximum_variance=maximum_variance).verify(adapter, Secret(secret_val))
    except Exception as exc:
        raise WebhookVerificationError(f"Invalid Paddle-Signature header: {exc}") from exc

    if not verified:
        raise WebhookVerificationError("Paddle webhook signature verification failed.")

    try:
        envelope = json.loads(bytes(raw_body).decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise WebhookVerificationError("Verified body is not valid UTF-8 JSON.") from exc

    if not isinstance(envelope, dict) or not envelope.get("event_type"):
        raise WebhookVerificationError("Malformed Paddle event envelope.")

    return envelope


def _extract_first_price_and_product(items: Any) -> tuple[str, str]:
    if not isinstance(items, list) or not items:
        return "", ""
    first = items[0] if isinstance(items[0], dict) else {}
    price_obj = first.get("price") if isinstance(first.get("price"), dict) else {}
    prod_obj = first.get("product") if isinstance(first.get("product"), dict) else {}

    price_id = str(price_obj.get("id") or first.get("price_id") or "").strip()
    product_id = str(
        prod_obj.get("id")
        or price_obj.get("product_id")
        or first.get("product_id")
        or ""
    ).strip()
    return price_id, product_id


def _extract_custom_user_id(data: Dict[str, Any]) -> Optional[int]:
    cdata = data.get("custom_data")
    if isinstance(cdata, dict):
        raw_uid = cdata.get("moebius_user_id")
        if raw_uid is not None and str(raw_uid).isdigit():
            return int(raw_uid)
    return None


def _handle_customer_event(data: Dict[str, Any], occurred_at: Optional[str]) -> Dict[str, Any]:
    customer_id = str(data.get("id") or "").strip()
    if not customer_id:
        return {"handled": False, "reason": "missing_customer_id"}
    email = str(data.get("email") or "").strip()
    rec = db.upsert_customer(customer_id=customer_id, email=email, event_at=occurred_at)
    return {"handled": True, "entity": "customer", "customer_id": rec["customer_id"]}


def _handle_subscription_event(data: Dict[str, Any], occurred_at: Optional[str]) -> Dict[str, Any]:
    subscription_id = str(data.get("id") or "").strip()
    customer_id = str(data.get("customer_id") or "").strip()
    status = str(data.get("status") or "").strip().lower()
    if not subscription_id or not customer_id or not status:
        return {"handled": False, "reason": "missing_subscription_fields"}

    price_id, product_id = _extract_first_price_and_product(data.get("items"))
    sched = data.get("scheduled_change")
    sched_action = str(sched.get("action")).strip().lower() if isinstance(sched, dict) and sched.get("action") else None
    sched_at = str(sched.get("effective_at")).strip() if isinstance(sched, dict) and sched.get("effective_at") else None
    uid = _extract_custom_user_id(data)

    rec = db.upsert_subscription(
        subscription_id=subscription_id,
        customer_id=customer_id,
        status=status,
        price_id=price_id,
        product_id=product_id,
        scheduled_change_action=sched_action,
        scheduled_change_at=sched_at,
        event_at=occurred_at,
        user_id=uid,
    )
    grants_access = billing.subscription_grants_pro_access(rec)
    return {
        "handled": True,
        "entity": "subscription",
        "subscription_id": subscription_id,
        "customer_id": customer_id,
        "status": rec["status"],
        "grants_pro_access": grants_access,
    }


def _handle_transaction_completed(data: Dict[str, Any], occurred_at: Optional[str]) -> Dict[str, Any]:
    txn_id = str(data.get("id") or "").strip()
    customer_id = str(data.get("customer_id") or "").strip()
    subscription_id = str(data.get("subscription_id") or "").strip()
    uid = _extract_custom_user_id(data)

    cust_obj = data.get("customer") if isinstance(data.get("customer"), dict) else {}
    email = str(cust_obj.get("email") or "").strip()

    if customer_id:
        if email or not db.get_customer(customer_id):
            db.upsert_customer(customer_id=customer_id, email=email, event_at=occurred_at)
        linked_uid = db.link_user_to_paddle_customer(
            customer_id=customer_id,
            email=email or None,
            user_id=uid,
            transaction_id=txn_id or None,
        )
        # If transaction is one-time Pro (no subscription_id), grant Pro unless Standard free price
        if not subscription_id:
            price_id, product_id = _extract_first_price_and_product(data.get("items"))
            is_free_std = (
                product_id in billing.FREE_STANDARD_PRODUCT_IDS
                or price_id in billing.FREE_STANDARD_PRICE_IDS
            )
            if linked_uid is not None and not is_free_std:
                db.set_user_tier(
                    linked_uid,
                    "pro",
                    paddle_customer_id=customer_id,
                    paddle_transaction_id=txn_id or None,
                )
        else:
            db.reconcile_customer_access(
                customer_id=customer_id,
                transaction_id=txn_id or None,
                user_id=uid,
            )

    return {
        "handled": True,
        "entity": "transaction",
        "transaction_id": txn_id,
        "customer_id": customer_id or None,
        "subscription_id": subscription_id or None,
    }


def dispatch_verified_webhook(envelope: Dict[str, Any]) -> Dict[str, Any]:
    """Route a signature-verified Paddle webhook envelope to typed idempotent handlers."""
    event_type = str(envelope.get("event_type") or "").strip()
    occurred_at = str(envelope.get("occurred_at") or "").strip() or None
    data = envelope.get("data")
    if not isinstance(data, dict):
        return {"received": True, "handled": False, "event_type": event_type}

    if event_type in CUSTOMER_EVENTS:
        res = _handle_customer_event(data, occurred_at)
    elif event_type in SUBSCRIPTION_EVENTS:
        res = _handle_subscription_event(data, occurred_at)
    elif event_type in TRANSACTION_EVENTS:
        res = _handle_transaction_completed(data, occurred_at)
    else:
        return {"received": True, "handled": False, "event_type": event_type}

    return {"received": True, "event_type": event_type, **res}


def build_paddle_sdk_client(dotenv_path: Optional[str] = None) -> Client:
    """Instantiate `paddle_billing.Client` reading environment and API key strictly from env vars."""
    client_cfg = config.get_paddle_client_config(dotenv_path)
    api_key = config.get_paddle_server_api_key(dotenv_path)
    sdk_env = Environment.PRODUCTION if client_cfg["environment"] == "production" else Environment.SANDBOX
    return Client(api_key, options=Options(sdk_env))


def mint_customer_portal_session_for_user(
    user_id: int,
    client_factory: Optional[Callable[[], Client]] = None,
) -> Dict[str, Any]:
    """Mint a Paddle-hosted Customer Portal session strictly for the authenticated `user_id`.

    Never accepts a client-supplied `customer_id`; resolves the customer and subscriptions
    from the server database (`users`, `customers`, `subscriptions`).
    """
    user = db.get_user_by_id(user_id)
    if not user:
        raise LookupError("Authenticated user not found.")

    customer_id = (user.get("paddle_customer_id") or "").strip()
    if not customer_id:
        # Attempt server-side match by user's verified username/email in mirrored `customers`
        uname = (user.get("username") or "").strip().lower()
        if "@" in uname:
            matched_cust = db.get_customer_by_email(uname)
            if matched_cust:
                customer_id = matched_cust["customer_id"]
                db.link_user_to_paddle_customer(customer_id, email=uname, user_id=user_id)

    if not customer_id:
        raise ValueError("No Paddle customer record is linked to your account yet. Subscribe on the Pricing page first.")

    customer_row = db.get_customer(customer_id)
    if not customer_row:
        # Ensure customer row is mirrored locally if user row already held `paddle_customer_id`
        uname = (user.get("username") or "").strip().lower()
        customer_row = db.upsert_customer(customer_id, uname if "@" in uname else "")

    subs = db.list_subscriptions_for_customer(customer_id)
    sub_ids: List[str] = [s["subscription_id"] for s in subs if s.get("subscription_id")][:25]

    paddle = (client_factory or build_paddle_sdk_client)()
    operation = CreateCustomerPortalSession(subscription_ids=sub_ids) if sub_ids else CreateCustomerPortalSession()
    portal_session = paddle.customer_portal_sessions.create(customer_id, operation)
    overview_url = portal_session.urls.general.overview
    if not overview_url:
        raise RuntimeError("Paddle did not return a Customer Portal overview URL.")

    return {
        "session_id": portal_session.id,
        "customer_id": customer_id,
        "subscription_ids": sub_ids,
        "url": overview_url,
    }
