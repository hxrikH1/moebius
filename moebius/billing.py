"""Account tier entitlements (möbius Standard vs. möbius Pro) and Paddle Billing v2 verification.

Implements:
1. Feature entitlement matrix (`STANDARD_FEATURES` vs `PRO_FEATURES`).
2. Official Paddle Billing v2 `Paddle-Signature` (`ts=<timestamp>;h1=<hmac_sha256>`) webhook
   verification with replay-window protection.
3. Custom Pro PDF template profile post-processor (`apply_pdf_profile`).
"""

from __future__ import annotations

import hashlib
import hmac
import re
import time
from typing import Any, Dict, List, Optional

TIERS = {"standard", "pro"}

PRO_FEATURES = {
    "multi_week_load_chart",
    "custom_pdf_profiles",
    "batch_ics_export",
}

# Statuses that grant Pro access (per product policy: active, trialing, and past_due grace period).
# Scheduled changes (e.g. scheduled_change_action='cancel' or 'pause') do NOT revoke access early;
# access is revoked only when `status` transitions to 'paused' or 'canceled'.
ACCESS_GRANTING_STATUSES = {"active", "trialing", "past_due"}
FREE_STANDARD_PRODUCT_IDS = {"pro_01m9r4nssjh1kqvk9r799aacap"}
FREE_STANDARD_PRICE_IDS = {"pri_01m9r4ntj9d1a9jg0zz7t147wr", "pri_01m9r4ntbdj6t86bzshzvw743e"}


def subscription_grants_pro_access(subscription: Optional[Dict[str, Any]]) -> bool:
    """Decide whether a mirrored Paddle subscription record currently grants paid Pro access.

    - Treats `active`, `trialing`, and `past_due` (grace period) as access-granting.
    - Ignores `scheduled_change_action` (`cancel` / `pause`) until `status` actually changes.
    - Revokes access when `status` is `canceled`, `paused`, or otherwise non-active.
    - Excludes free Standard-tier subscriptions if mirrored.
    """
    if not subscription or not isinstance(subscription, dict):
        return False
    status = str(subscription.get("status") or "").strip().lower()
    if status not in ACCESS_GRANTING_STATUSES:
        return False
    product_id = str(subscription.get("product_id") or "").strip()
    price_id = str(subscription.get("price_id") or "").strip()
    if product_id in FREE_STANDARD_PRODUCT_IDS or price_id in FREE_STANDARD_PRICE_IDS:
        return False
    return True


def normalize_tier(value: Optional[str]) -> str:
    t = (value or "standard").strip().lower()
    return "pro" if t == "pro" else "standard"


def has_feature(tier: Optional[str], feature: str) -> bool:
    if feature not in PRO_FEATURES:
        return True
    return normalize_tier(tier) == "pro"


def verify_paddle_webhook_signature(
    raw_body: bytes,
    signature_header: str,
    webhook_secret: str,
    tolerance_seconds: int = 300,
    now_ts: Optional[int] = None,
) -> bool:
    """Verify Paddle Billing v2 `Paddle-Signature: ts=...;h1=...` header via HMAC-SHA256."""
    if not raw_body or not signature_header or not webhook_secret:
        return False

    ts_val: Optional[str] = None
    h1_signatures: List[str] = []
    for part in signature_header.split(";"):
        part = part.strip()
        if "=" not in part:
            continue
        k, v = part.split("=", 1)
        if k.strip() == "ts":
            ts_val = v.strip()
        elif k.strip() == "h1":
            h1_signatures.append(v.strip())

    if not ts_val or not h1_signatures or not ts_val.isdigit():
        return False

    current = int(now_ts if now_ts is not None else time.time())
    if abs(current - int(ts_val)) > tolerance_seconds:
        return False

    signed_payload = ts_val.encode("utf-8") + b":" + raw_body
    expected = hmac.new(
        webhook_secret.encode("utf-8"),
        signed_payload,
        hashlib.sha256,
    ).hexdigest()

    return any(hmac.compare_digest(expected, cand) for cand in h1_signatures)


VALID_CATEGORIES = {
    "training",
    "team",
    "meal",
    "travel",
    "club",
    "u23",
    "match",
    "individual",
    "off",
    "personal",
}

CATEGORY_ALIASES = {
    "medical": "individual",
    "physio": "individual",
    "meeting": "team",
}

COUNTRY_HEADER_CANDIDATES = (
    "x-vercel-ip-country",
    "cf-ipcountry",
    "cloudfront-viewer-country",
    "x-appengine-country",
    "x-country-code",
)
INVALID_COUNTRY_SENTINELS = {"XX", "ZZ", "T1", "AA", "OTHERS", "UNKNOWN"}
ISO_COUNTRY_RE = re.compile(r"^[A-Z]{2}$")


def detect_country_from_headers(headers: Any) -> Optional[str]:
    """Extract a valid ISO 3166-1 alpha-2 country code from edge/proxy request headers.

    Returns `None` when absent or when an internal/unknown sentinel (e.g. 'XX', 'T1', 'OTHERS')
    is present so `Paddle.PricePreview()` auto-detects location from the visitor's IP.
    """
    if not headers:
        return None
    getter = getattr(headers, "get", None)
    if not callable(getter):
        return None
    for header_name in COUNTRY_HEADER_CANDIDATES:
        raw = getter(header_name) or getter(header_name.upper())
        if not raw:
            continue
        candidate = str(raw).strip().upper()
        if candidate in INVALID_COUNTRY_SENTINELS:
            continue
        if ISO_COUNTRY_RE.match(candidate):
            return candidate
    return None


def apply_pdf_profile(events: List[Dict[str, Any]], profile: Optional[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Apply a Pro custom PDF profile (keyword -> category overrides and auto-mute rules)."""
    if not profile or not isinstance(profile, dict):
        return events

    rules = profile.get("rules") or []
    mute_keywords = [
        str(w).strip().lower()
        for w in (profile.get("auto_mute") or [])
        if str(w).strip()
    ]

    for ev in events:
        title_low = (ev.get("title") or "").lower()
        for rule in rules:
            if not isinstance(rule, dict):
                continue
            kw = str(rule.get("keyword") or "").strip().lower()
            raw_cat = str(rule.get("category") or "").strip().lower()
            cat = CATEGORY_ALIASES.get(raw_cat, raw_cat)
            if kw and cat in VALID_CATEGORIES and re.search(re.escape(kw), title_low):
                ev["category"] = cat
                break
        if mute_keywords and any(mk in title_low for mk in mute_keywords):
            ev["hidden"] = True

    return events
