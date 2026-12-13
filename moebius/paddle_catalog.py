r"""Idempotent Paddle Billing v1 Sandbox Catalog Provisioner for möbius.

Creates the complete `möbius Standard` and `möbius Pro` product & price catalog in
Paddle Sandbox (`https://sandbox-api.paddle.com`), including:
- `möbius Standard` — Free (`"0"` EUR + GB/US/AU overrides, monthly & annual)
- `möbius Pro` — EUR 5.00/month (`"500"`) & EUR 50.00/year (`"5000"`), 7-day free trial,
  plus PPP-adjusted country price overrides for UK (`GB`/GBP), USA (`US`/USD), and Australia (`AU`/AUD).

Reads `PADDLE_SANDBOX_API_KEY` from `.env` or environment variables without ever printing secrets.

Usage:
    .\.venv\Scripts\python.exe -m moebius.paddle_catalog --sync-billing-js
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable, Dict, List, Optional, Tuple

from moebius import config

LIVE_API_BASE = "https://api.paddle.com"
SANDBOX_API_BASE = "https://sandbox-api.paddle.com"

# PPP-adjusted pricing matrix (lowest denomination integer strings per Paddle Billing spec)
CATALOG_SPEC: List[Dict[str, Any]] = [
    {
        "key": "standard",
        "name": "möbius Standard",
        "tax_category": "standard",
        "description": (
            "Free 100% local weekly athlete PDF schedule parser (EN/DE/IT), "
            "daily blocks, free recovery windows, rule-based chat, and single-week .ics export."
        ),
        "prices": [
            {
                "key": "standard_monthly",
                "name": "Standard Monthly (Free)",
                "description": "möbius Standard — Free (Monthly)",
                "billing_cycle": {"interval": "month", "frequency": 1},
                "trial_period": None,
                "unit_price": {"amount": "0", "currency_code": "EUR"},
                "unit_price_overrides": [
                    {"country_codes": ["GB"], "unit_price": {"amount": "0", "currency_code": "GBP"}},
                    {"country_codes": ["US"], "unit_price": {"amount": "0", "currency_code": "USD"}},
                    {"country_codes": ["AU"], "unit_price": {"amount": "0", "currency_code": "AUD"}},
                ],
            },
            {
                "key": "standard_annual",
                "name": "Standard Annual (Free)",
                "description": "möbius Standard — Free (Annual)",
                "billing_cycle": {"interval": "year", "frequency": 1},
                "trial_period": None,
                "unit_price": {"amount": "0", "currency_code": "EUR"},
                "unit_price_overrides": [
                    {"country_codes": ["GB"], "unit_price": {"amount": "0", "currency_code": "GBP"}},
                    {"country_codes": ["US"], "unit_price": {"amount": "0", "currency_code": "USD"}},
                    {"country_codes": ["AU"], "unit_price": {"amount": "0", "currency_code": "AUD"}},
                ],
            },
        ],
    },
    {
        "key": "pro",
        "name": "möbius Pro",
        "tax_category": "standard",
        "description": (
            "6-week training-load trend chart, custom club PDF template profiles, "
            "and batch multi-week .ics calendar export with native VALARM alerts."
        ),
        "prices": [
            {
                "key": "pro_monthly",
                "name": "Pro Monthly",
                "description": "möbius Pro — Monthly (includes 7-day free trial)",
                "billing_cycle": {"interval": "month", "frequency": 1},
                "trial_period": {"interval": "day", "frequency": 7},
                "unit_price": {"amount": "500", "currency_code": "EUR"},
                "unit_price_overrides": [
                    {"country_codes": ["GB"], "unit_price": {"amount": "450", "currency_code": "GBP"}},
                    {"country_codes": ["US"], "unit_price": {"amount": "550", "currency_code": "USD"}},
                    {"country_codes": ["AU"], "unit_price": {"amount": "850", "currency_code": "AUD"}},
                ],
            },
            {
                "key": "pro_annual",
                "name": "Pro Annual",
                "description": "möbius Pro — Annual (includes 7-day free trial, 2 months free)",
                "billing_cycle": {"interval": "year", "frequency": 1},
                "trial_period": {"interval": "day", "frequency": 7},
                "unit_price": {"amount": "5000", "currency_code": "EUR"},
                "unit_price_overrides": [
                    {"country_codes": ["GB"], "unit_price": {"amount": "4500", "currency_code": "GBP"}},
                    {"country_codes": ["US"], "unit_price": {"amount": "5500", "currency_code": "USD"}},
                    {"country_codes": ["AU"], "unit_price": {"amount": "8500", "currency_code": "AUD"}},
                ],
            },
        ],
    },
]


def format_minor_units(amount_str: str, currency: str) -> str:
    cents = int(amount_str)
    return f"{currency} {cents / 100:.2f}"


def compute_annual_savings() -> List[Dict[str, Any]]:
    """Calculate annual savings (12 * monthly - annual) for base EUR and each country override."""
    pro_spec = next(p for p in CATALOG_SPEC if p["key"] == "pro")
    monthly = next(pr for pr in pro_spec["prices"] if pr["key"] == "pro_monthly")
    annual = next(pr for pr in pro_spec["prices"] if pr["key"] == "pro_annual")

    rows: List[Dict[str, Any]] = []

    def _add_row(region: str, m_price: Dict[str, str], y_price: Dict[str, str]) -> None:
        cur = m_price["currency_code"]
        m_cents = int(m_price["amount"])
        y_cents = int(y_price["amount"])
        twelve_months = 12 * m_cents
        saved_cents = twelve_months - y_cents
        pct = round((saved_cents / twelve_months) * 100, 1) if twelve_months > 0 else 0.0
        rows.append(
            {
                "region": region,
                "currency": cur,
                "monthly_amount": m_price["amount"],
                "annual_amount": y_price["amount"],
                "twelve_months_cents": twelve_months,
                "saved_cents": saved_cents,
                "saved_formatted": format_minor_units(str(saved_cents), cur),
                "effective_monthly_formatted": format_minor_units(str(round(y_cents / 12)), cur),
                "percent_saved": pct,
            }
        )

    _add_row("Eurozone / Default (EUR)", monthly["unit_price"], annual["unit_price"])
    y_overrides = {tuple(o["country_codes"]): o["unit_price"] for o in annual["unit_price_overrides"]}
    labels = {("GB",): "United Kingdom (GB)", ("US",): "United States (US)", ("AU",): "Australia (AU)"}
    for m_ov in monthly["unit_price_overrides"]:
        cc = tuple(m_ov["country_codes"])
        _add_row(labels.get(cc, ",".join(cc)), m_ov["unit_price"], y_overrides[cc])

    return rows


def load_sandbox_api_key(env_paths: Optional[List[str]] = None) -> Optional[str]:
    """Load `PADDLE_SANDBOX_API_KEY` from environment or `.env` files without printing it."""
    direct = os.environ.get("PADDLE_SANDBOX_API_KEY") or os.environ.get("PADDLE_API_KEY")
    if direct and direct.strip():
        return direct.strip()

    candidates = env_paths or [
        os.path.join(config.ROOT_DIR, ".env"),
        os.path.expanduser("~/.env"),
    ]
    for path in candidates:
        if not os.path.isfile(path):
            continue
        try:
            with open(path, "r", encoding="utf-8") as f:
                for raw_line in f:
                    line = raw_line.strip()
                    if not line or line.startswith("#") or "=" not in line:
                        continue
                    k, v = line.split("=", 1)
                    if k.strip() in ("PADDLE_SANDBOX_API_KEY", "PADDLE_API_KEY"):
                        cleaned = v.strip().strip('"').strip("'")
                        if cleaned:
                            return cleaned
        except OSError:
            continue
    return None


def _default_transport(
    method: str,
    url: str,
    api_key: str,
    payload: Optional[Dict[str, Any]] = None,
) -> Tuple[int, Dict[str, Any]]:
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Paddle-Version": "1",
        "Accept": "application/json",
        "User-Agent": "moebius-paddle-provisioner/1.0",
    }
    body_bytes: Optional[bytes] = None
    if payload is not None:
        body_bytes = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"

    req = urllib.request.Request(url, data=body_bytes, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(err_body)
        except json.JSONDecodeError:
            parsed = {"error": {"detail": err_body}}
        return exc.code, parsed


class PaddleApiClient:
    def __init__(
        self,
        api_key: str,
        base_url: str = LIVE_API_BASE,
        transport: Callable[[str, str, str, Optional[Dict[str, Any]]], Tuple[int, Dict[str, Any]]] = _default_transport,
    ):
        if not api_key:
            raise ValueError("Missing Paddle API key.")
        self._api_key = api_key
        self._base_url = base_url.rstrip("/")
        self._transport = transport

    def _request(self, method: str, path: str, payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        status, data = self._transport(method, f"{self._base_url}{path}", self._api_key, payload)
        if status >= 400:
            err = data.get("error") or data
            raise RuntimeError(f"Paddle API {method} {path} failed (HTTP {status}): {json.dumps(err)}")
        return data

    def list_products(self) -> List[Dict[str, Any]]:
        res = self._request("GET", "/products?status=active&per_page=100")
        return list(res.get("data") or [])

    def list_prices(self, product_id: str) -> List[Dict[str, Any]]:
        q = urllib.parse.urlencode({"product_id": product_id, "status": "active", "per_page": "100"})
        res = self._request("GET", f"/prices?{q}")
        return list(res.get("data") or [])

    def list_discounts(self) -> List[Dict[str, Any]]:
        res = self._request("GET", "/discounts?status=active&per_page=100")
        return list(res.get("data") or [])

    def create_product(self, name: str, tax_category: str, description: str, custom_data: Optional[Dict[str, Any]]) -> Dict[str, Any]:
        payload: Dict[str, Any] = {
            "name": name,
            "tax_category": tax_category,
            "description": description,
        }
        if custom_data:
            payload["custom_data"] = custom_data
        return self._request("POST", "/products", payload)["data"]

    def create_price(self, product_id: str, spec: Dict[str, Any]) -> Dict[str, Any]:
        payload: Dict[str, Any] = {
            "product_id": product_id,
            "name": spec["name"],
            "description": spec["description"],
            "unit_price": spec["unit_price"],
        }
        if spec.get("unit_price_overrides"):
            payload["unit_price_overrides"] = spec["unit_price_overrides"]
        if spec.get("custom_data"):
            payload["custom_data"] = spec["custom_data"]
        elif spec.get("key"):
            payload["custom_data"] = {"moebius_price_key": spec["key"]}
        if spec.get("billing_cycle"):
            payload["billing_cycle"] = spec["billing_cycle"]
        if spec.get("trial_period"):
            trial_copy = {
                k: v for k, v in spec["trial_period"].items()
                if k in ("interval", "frequency", "requires_payment_method")
            }
            payload["trial_period"] = trial_copy
        return self._request("POST", "/prices", payload)["data"]

    def create_discount(self, src_discount: Dict[str, Any], id_map: Dict[str, str]) -> Dict[str, Any]:
        payload: Dict[str, Any] = {
            "amount": str(src_discount["amount"]),
            "description": src_discount["description"],
            "type": src_discount["type"],
            "enabled_for_checkout": bool(src_discount.get("enabled_for_checkout", True)),
            "recur": bool(src_discount.get("recur", False)),
        }
        for opt_key in ("code", "currency_code", "maximum_recurring_intervals", "usage_limit", "expires_at", "custom_data"):
            if src_discount.get(opt_key) is not None:
                payload[opt_key] = src_discount[opt_key]
        if src_discount.get("restrict_to"):
            mapped = [id_map.get(rid, rid) for rid in src_discount["restrict_to"] if id_map.get(rid)]
            if mapped:
                payload["restrict_to"] = mapped
        return self._request("POST", "/discounts", payload)["data"]


class PaddleSandboxClient(PaddleApiClient):
    def __init__(
        self,
        api_key: str,
        base_url: str = SANDBOX_API_BASE,
        transport: Callable[[str, str, str, Optional[Dict[str, Any]]], Tuple[int, Dict[str, Any]]] = _default_transport,
    ):
        if not api_key:
            raise ValueError("Missing PADDLE_SANDBOX_API_KEY.")
        if "sandbox-api.paddle.com" not in base_url:
            raise ValueError("PaddleSandboxClient only targets https://sandbox-api.paddle.com.")
        super().__init__(api_key=api_key, base_url=base_url, transport=transport)


def provision_catalog(client: PaddleSandboxClient) -> Dict[str, Any]:
    """Idempotently create `möbius Standard` and `möbius Pro` products and prices in Sandbox."""
    existing_products = client.list_products()
    by_key_or_name: Dict[str, Dict[str, Any]] = {}
    for prod in existing_products:
        cdata = prod.get("custom_data") or {}
        if isinstance(cdata, dict) and cdata.get("moebius_plan_key"):
            by_key_or_name[cdata["moebius_plan_key"]] = prod
        by_key_or_name[prod.get("name", "")] = prod

    created_summary: Dict[str, Any] = {"products": [], "price_ids": {}}

    for prod_spec in CATALOG_SPEC:
        prod = by_key_or_name.get(prod_spec["key"]) or by_key_or_name.get(prod_spec["name"])
        was_created = False
        if not prod:
            prod = client.create_product(
                name=prod_spec["name"],
                tax_category=prod_spec["tax_category"],
                description=prod_spec["description"],
                custom_data={"moebius_plan_key": prod_spec["key"]},
            )
            was_created = True

        prod_id = prod["id"]
        existing_prices = client.list_prices(prod_id)
        prices_by_key: Dict[str, Dict[str, Any]] = {}
        for pr in existing_prices:
            pcdata = pr.get("custom_data") or {}
            if isinstance(pcdata, dict) and pcdata.get("moebius_price_key"):
                prices_by_key[pcdata["moebius_price_key"]] = pr
            elif pr.get("name"):
                prices_by_key[pr["name"]] = pr

        out_prices: List[Dict[str, Any]] = []
        for price_spec in prod_spec["prices"]:
            pr = prices_by_key.get(price_spec["key"]) or prices_by_key.get(price_spec["name"])
            pr_created = False
            if not pr:
                pr = client.create_price(prod_id, price_spec)
                pr_created = True
            created_summary["price_ids"][price_spec["key"]] = pr["id"]
            out_prices.append(
                {
                    "key": price_spec["key"],
                    "id": pr["id"],
                    "name": pr.get("name") or price_spec["name"],
                    "interval": (pr.get("billing_cycle") or {}).get("interval", "one_time"),
                    "unit_price": pr.get("unit_price") or price_spec["unit_price"],
                    "trial_period": pr.get("trial_period"),
                    "unit_price_overrides": pr.get("unit_price_overrides") or price_spec["unit_price_overrides"],
                    "created": pr_created,
                }
            )

        created_summary["products"].append(
            {
                "key": prod_spec["key"],
                "id": prod_id,
                "name": prod.get("name") or prod_spec["name"],
                "created": was_created,
                "prices": out_prices,
            }
        )

    created_summary["annual_savings"] = compute_annual_savings()
    return created_summary


def sync_price_ids_to_billing_js(price_ids: Dict[str, str], billing_js_path: Optional[str] = None) -> bool:
    """Write provisioned Standard & Pro Price IDs into `docs/moebius/tiers.js` (or custom path)."""
    target = billing_js_path or os.path.join(config.ROOT_DIR, "docs", "moebius", "tiers.js")
    if not os.path.isfile(target):
        return False

    with open(target, "r", encoding="utf-8") as f:
        text = f.read()

    # Legacy billing.js format support + tiers.js format support
    pro_m = price_ids.get("pro_monthly", "")
    pro_y = price_ids.get("pro_annual", "")
    std_m = price_ids.get("standard_monthly", "")
    std_y = price_ids.get("standard_annual", "")

    if "proMonthlyPriceId:" in text:
        if pro_m:
            text = re.sub(r'(proMonthlyPriceId:\s*")[^"]*(")', rf"\g<1>{pro_m}\2", text)
            text = re.sub(r'(proPriceId:\s*")[^"]*(")', rf"\g<1>{pro_m}\2", text)
        if pro_y:
            text = re.sub(r'(proAnnualPriceId:\s*")[^"]*(")', rf"\g<1>{pro_y}\2", text)
    else:
        if std_m and std_y:
            text = re.sub(
                r'(name:\s*"Standard"[\s\S]*?priceId:\s*\{\s*month:\s*")[^"]*("[\s\S]*?year:\s*")[^"]*(")',
                rf"\g<1>{std_m}\2{std_y}\3",
                text,
                count=1,
            )
        if pro_m and pro_y:
            text = re.sub(
                r'(name:\s*"Pro"[\s\S]*?priceId:\s*\{\s*month:\s*")[^"]*("[\s\S]*?year:\s*")[^"]*(")',
                rf"\g<1>{pro_m}\2{pro_y}\3",
                text,
                count=1,
            )

    with open(target, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    return True


def sync_paddle_env_js(target_path: Optional[str] = None, dotenv_path: Optional[str] = None) -> str:
    """Generate `docs/moebius/paddle-env.js` strictly from `PADDLE_ENV` and `PADDLE_CLIENT_TOKEN`.

    Fails loudly if either variable is unset or invalid; never reads or outputs `pdl_*` secret keys.
    """
    cfg = config.get_paddle_client_config(dotenv_path=dotenv_path)
    out_path = target_path or os.path.join(config.ROOT_DIR, "docs", "moebius", "paddle-env.js")
    payload = {
        "environment": cfg["environment"],
        "clientToken": cfg["clientToken"],
        "countryCode": None,
        "customerEmail": None,
    }
    js_content = (
        "/* Auto-generated from .env by `python -m moebius.paddle_catalog --sync-env`.\n"
        " * Contains ONLY public Paddle.js client config (never server-side API keys). */\n"
        f"window.__MOEBIUS_PADDLE_ENV__ = {json.dumps(payload)};\n"
    )
    assert "pdl_" not in js_content, "Security violation: server API key prefix detected in client bundle."
    with open(out_path, "w", encoding="utf-8", newline="\n") as f:
        f.write(js_content)
    return out_path


def ensure_webhook_destination(
    destination_url: str,
    api_key: str,
    live: bool = False,
) -> Dict[str, Any]:
    """Idempotently create (never delete) a permanent Paddle webhook destination (Live or Sandbox)
    and write its `endpoint_secret_key` (`pdl_ntfset_...`) into `.env` as `PADDLE_WEBHOOK_SECRET`.
    """
    from paddle_billing import Client, Environment, Options
    from paddle_billing.Entities.Events import EventTypeName
    from paddle_billing.Entities.NotificationSettings import NotificationSettingType
    from paddle_billing.Resources.NotificationSettings.Operations import CreateNotificationSetting

    sdk_env = Environment.PRODUCTION if live else Environment.SANDBOX
    label = "Live" if live else "Sandbox"
    client = Client(api_key, options=Options(sdk_env))
    existing = [n for n in client.notification_settings.list() if n.destination == destination_url]
    if existing:
        ns = existing[0]
        was_created = False
    else:
        ns = client.notification_settings.create(
            CreateNotificationSetting(
                description=f"möbius Fulfillment Webhook ({label})",
                destination=destination_url,
                type=NotificationSettingType.Url,
                include_sensitive_fields=False,
                subscribed_events=[
                    EventTypeName.SubscriptionCreated,
                    EventTypeName.SubscriptionUpdated,
                    EventTypeName.SubscriptionCanceled,
                    EventTypeName.SubscriptionActivated,
                    EventTypeName.SubscriptionTrialing,
                    EventTypeName.SubscriptionPastDue,
                    EventTypeName.SubscriptionPaused,
                    EventTypeName.SubscriptionResumed,
                    EventTypeName.CustomerCreated,
                    EventTypeName.CustomerUpdated,
                    EventTypeName.TransactionCompleted,
                ],
            )
        )
        was_created = True

    env_path = os.path.join(config.ROOT_DIR, ".env")
    lines = open(env_path, "r", encoding="utf-8-sig").read().splitlines() if os.path.isfile(env_path) else []
    kv = [l for l in lines if l.strip() and not l.startswith("PADDLE_WEBHOOK_SECRET=")]
    kv.append(f"PADDLE_WEBHOOK_SECRET={ns.endpoint_secret_key}")
    with open(env_path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(kv) + "\n")

    return {
        "id": ns.id,
        "destination": ns.destination,
        "active": ns.active,
        "created": was_created,
        "saved_webhook_secret_to_env": True,
    }


def _find_flyctl() -> str:
    import shutil

    for candidate in ("flyctl", "fly", os.path.expanduser(r"~\.fly\bin\flyctl.exe")):
        found = shutil.which(candidate) if not os.path.isabs(candidate) else (candidate if os.path.isfile(candidate) else None)
        if found:
            return found
    raise RuntimeError("flyctl.exe not found. Run `iwr https://fly.io/install.ps1 -useb | iex` first.")


def _read_windows_clipboard() -> str:
    import subprocess

    try:
        out = subprocess.check_output(
            ["powershell", "-NoProfile", "-Command", "Get-Clipboard"],
            text=True,
            timeout=5,
        )
        return (out or "").strip()
    except Exception:
        return ""


def deploy_to_fly_io(secrets_only: bool = False) -> int:
    """BOM-free helper: reads full ~69-char Sandbox API key from .env or Windows Clipboard,
    registers webhook destination, and pushes secrets (plus optional deploy) to Fly.io."""
    import subprocess

    env_path = os.path.join(config.ROOT_DIR, ".env")
    raw_lines = open(env_path, "r", encoding="utf-8-sig").read().splitlines() if os.path.isfile(env_path) else []
    env_map: Dict[str, str] = {}
    for line in raw_lines:
        s = line.strip()
        if s and not s.startswith("#") and "=" in s:
            k, v = s.split("=", 1)
            env_map[k.strip()] = v.strip().strip('"').strip("'")

    env_map.setdefault("PADDLE_ENV", "sandbox")
    env_map.setdefault("PADDLE_CLIENT_TOKEN", "test_6f5fe2b208786ebca39536996f9")

    def _is_full_secret_key(val: str) -> bool:
        # Note: The 42-char string in Paddle's table (`pdl_sdbx_apikey_01...`) is only the Key ID;
        # the full secret key shown once upon "+ New API key" is ~69 chars (`pdl_sdbx_apikey_01..._<secret>`).
        return val.startswith("pdl_sdbx_apikey_") and len(val) >= 60

    api_key = env_map.get("PADDLE_SANDBOX_API_KEY", "")
    if not _is_full_secret_key(api_key):
        clip = _read_windows_clipboard()
        if _is_full_secret_key(clip):
            api_key = clip

    while not _is_full_secret_key(api_key):
        if len(api_key) == 42 and api_key.startswith("pdl_sdbx_apikey_"):
            print(
                "Note: That 42-character string is only the API Key ID from Paddle's table (missing the secret tail).\n"
                "In https://sandbox-vendors.paddle.com/authentication-v2, click '+ New API key', check All permissions,\n"
                "click Save, and copy the full ~69-character secret key shown ONCE in the popup."
            )
        input("Copy the full ~69-char API key to clipboard (Ctrl+C), then press ENTER here: ")
        clip = _read_windows_clipboard()
        if _is_full_secret_key(clip):
            api_key = clip
        else:
            if os.path.isfile(env_path):
                for line in open(env_path, "r", encoding="utf-8-sig").read().splitlines():
                    if line.strip().startswith("PADDLE_SANDBOX_API_KEY="):
                        cand = line.split("=", 1)[1].strip().strip('"').strip("'")
                        if _is_full_secret_key(cand):
                            api_key = cand
            if not _is_full_secret_key(api_key):
                print(f"Still saw length {len(clip)} (need full ~69-char secret from '+ New API key' popup).")

    env_map["PADDLE_SANDBOX_API_KEY"] = api_key
    with open(env_path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(f"{k}={v}" for k, v in env_map.items()) + "\n")
    print("[1/3] Saved full Sandbox API key to BOM-free .env.")

    app_name = "mbius"
    fly_toml = os.path.join(config.ROOT_DIR, "fly.toml")
    if os.path.isfile(fly_toml):
        m = re.search(r'^\s*app\s*=\s*[\'"]([^\'"]+)[\'"]', open(fly_toml, "r", encoding="utf-8-sig").read(), re.M)
        if m:
            app_name = m.group(1).strip()

    webhook_url = f"https://{app_name}.fly.dev/api/webhooks/paddle"
    pricing_url = f"https://{app_name}.fly.dev/pricing"

    wh_info = ensure_webhook_destination(webhook_url, api_key)
    print(f"[2/3] Paddle Sandbox webhook destination ready: {wh_info['destination']} (id={wh_info['id']})")
    for line in open(env_path, "r", encoding="utf-8-sig").read().splitlines():
        if line.startswith("PADDLE_WEBHOOK_SECRET="):
            env_map["PADDLE_WEBHOOK_SECRET"] = line.split("=", 1)[1].strip()

    code, _ = _default_transport("PATCH", f"{SANDBOX_API_BASE}/settings/checkout-url", api_key, {"default_url": pricing_url})
    if code == 200:
        print(f"      Updated Paddle Sandbox Default Payment Link -> {pricing_url}")

    fly_bin = _find_flyctl()
    fly_secrets = dict(env_map)
    fly_secrets.update(
        MOEBIUS_DEPLOYMENT_MODE="cloud",
        MOEBIUS_DB_ENGINE="file",
        MOEBIUS_DATA_DIR="/data",
    )
    secrets_payload = ("\n".join(f"{k}={v}" for k, v in fly_secrets.items()) + "\n").encode("utf-8")

    if secrets_only:
        print(f"[3/3] Updating live secrets on https://{app_name}.fly.dev (no Docker rebuild needed)...")
        imp = subprocess.run([fly_bin, "secrets", "import"], input=secrets_payload)
        return imp.returncode

    print("[3/4] Staging BOM-free secrets on Fly.io...")
    imp = subprocess.run([fly_bin, "secrets", "import", "--stage"], input=secrets_payload)
    if imp.returncode != 0:
        return imp.returncode

    print(f"[4/4] Deploying https://{app_name}.fly.dev ...")
    dep = subprocess.run([fly_bin, "deploy", "--yes"])
    if dep.returncode == 0:
        print(f"\nSUCCESS! Live URL: https://{app_name}.fly.dev/pricing")
        print(f"Webhook URL:       {webhook_url}")
    return dep.returncode


def replace_catalog_ids_across_codebase(
    id_mapping: Dict[str, str],
    target_files: Optional[List[str]] = None,
) -> List[str]:
    """Replace Sandbox `pro_...`, `pri_...`, and `dsc_...` IDs with Live IDs across app files."""
    if not id_mapping:
        return []
    files = target_files or [
        os.path.join(config.ROOT_DIR, "docs", "moebius", "tiers.js"),
        os.path.join(config.ROOT_DIR, "moebius", "billing.py"),
    ]
    modified: List[str] = []
    for path in files:
        if not os.path.isfile(path):
            continue
        original = open(path, "r", encoding="utf-8").read()
        updated = original
        for old_id, new_id in id_mapping.items():
            if old_id and new_id and old_id != new_id:
                updated = updated.replace(old_id, new_id)
        if updated != original:
            with open(path, "w", encoding="utf-8", newline="\n") as f:
                f.write(updated)
            modified.append(path)
    return modified


def migrate_catalog_between_clients(
    source_client: PaddleApiClient,
    dest_client: PaddleApiClient,
) -> Dict[str, Any]:
    """Read active non-junk products, prices, and discounts from `source_client` (Sandbox)
    and idempotently recreate them in `dest_client` (Live), returning the old -> new ID map."""
    id_mapping: Dict[str, str] = {}
    migrated_products: List[Dict[str, Any]] = []
    migrated_discounts: List[Dict[str, Any]] = []

    dest_products = dest_client.list_products()
    dest_by_name_or_key: Dict[str, Dict[str, Any]] = {}
    for dp in dest_products:
        cdata = dp.get("custom_data") or {}
        if isinstance(cdata, dict) and cdata.get("moebius_plan_key"):
            dest_by_name_or_key[cdata["moebius_plan_key"]] = dp
        if dp.get("name"):
            dest_by_name_or_key[dp["name"]] = dp

    for src_prod in source_client.list_products():
        name = (src_prod.get("name") or "").strip()
        cdata = src_prod.get("custom_data") if isinstance(src_prod.get("custom_data"), dict) else {}
        plan_key = (cdata or {}).get("moebius_plan_key")
        # Skip unrelated test/junk items
        if not plan_key and not any(tok in name.lower() for tok in ("möbius", "moebius", "standard", "pro")):
            continue
        if any(junk in name.lower() for junk in ("test", "junk", "temp", "dummy")):
            continue

        live_prod = (dest_by_name_or_key.get(plan_key) if plan_key else None) or dest_by_name_or_key.get(name)
        if not live_prod:
            live_prod = dest_client.create_product(
                name=name,
                tax_category=src_prod.get("tax_category") or "standard",
                description=src_prod.get("description") or "",
                custom_data=cdata,
            )
        id_mapping[src_prod["id"]] = live_prod["id"]

        dest_prices = dest_client.list_prices(live_prod["id"])
        dest_pr_lookup: Dict[str, Dict[str, Any]] = {}
        for dpr in dest_prices:
            pc = dpr.get("custom_data") if isinstance(dpr.get("custom_data"), dict) else {}
            if pc and pc.get("moebius_price_key"):
                dest_pr_lookup[pc["moebius_price_key"]] = dpr
            if dpr.get("name"):
                dest_pr_lookup[dpr["name"]] = dpr

        price_pairs: List[Dict[str, str]] = []
        for src_pr in source_client.list_prices(src_prod["id"]):
            pr_name = (src_pr.get("name") or "").strip()
            if any(junk in pr_name.lower() for junk in ("test", "junk", "temp", "dummy")):
                continue
            prc = src_pr.get("custom_data") if isinstance(src_pr.get("custom_data"), dict) else {}
            pr_key = (prc or {}).get("moebius_price_key")
            live_pr = (dest_pr_lookup.get(pr_key) if pr_key else None) or dest_pr_lookup.get(pr_name)
            if not live_pr:
                live_pr = dest_client.create_price(
                    live_prod["id"],
                    {
                        "name": pr_name or src_pr.get("description") or "Plan",
                        "description": src_pr.get("description") or pr_name,
                        "unit_price": src_pr["unit_price"],
                        "unit_price_overrides": src_pr.get("unit_price_overrides") or [],
                        "billing_cycle": src_pr.get("billing_cycle"),
                        "trial_period": src_pr.get("trial_period"),
                        "custom_data": prc,
                    },
                )
            id_mapping[src_pr["id"]] = live_pr["id"]
            price_pairs.append({"name": pr_name, "sandbox_id": src_pr["id"], "live_id": live_pr["id"]})

        migrated_products.append(
            {
                "name": name,
                "sandbox_id": src_prod["id"],
                "live_id": live_prod["id"],
                "prices": price_pairs,
            }
        )

    dest_discounts_by_code = {
        d.get("code") or d.get("description"): d for d in dest_client.list_discounts()
    }
    for src_disc in source_client.list_discounts():
        desc = (src_disc.get("description") or "").strip()
        if any(junk in desc.lower() for junk in ("test", "junk", "temp", "dummy")):
            continue
        lookup_k = src_disc.get("code") or desc
        live_disc = dest_discounts_by_code.get(lookup_k)
        if not live_disc:
            live_disc = dest_client.create_discount(src_disc, id_mapping)
        id_mapping[src_disc["id"]] = live_disc["id"]
        migrated_discounts.append(
            {"description": desc, "sandbox_id": src_disc["id"], "live_id": live_disc["id"]}
        )

    return {
        "id_mapping": id_mapping,
        "products": migrated_products,
        "discounts": migrated_discounts,
    }


def migrate_sandbox_to_live(webhook_url: str, checkout_url: str) -> int:
    """Full Part 1 Go-Live migration (local code & .env only — does NOT deploy to production yet):
    1. Recreates catalog (products, prices, discounts) from Sandbox -> Live.
    2. Replaces Sandbox IDs across `docs/moebius/tiers.js` and `moebius/billing.py`.
    3. Creates a Live client-side token (`live_...`) and updates `.env` + `docs/moebius/paddle-env.js`.
    4. Creates a Live webhook notification destination and updates `PADDLE_WEBHOOK_SECRET` in `.env`.
    5. Attempts `PATCH /settings/checkout-url` on Live (reporting cleanly if domain approval is pending).
    """
    from paddle_billing import Client, Environment, Options
    from paddle_billing.Resources.ClientTokens.Operations import CreateClientToken

    env_path = os.path.join(config.ROOT_DIR, ".env")
    raw_lines = open(env_path, "r", encoding="utf-8-sig").read().splitlines() if os.path.isfile(env_path) else []
    env_map: Dict[str, str] = {}
    for line in raw_lines:
        s = line.strip()
        if s and not s.startswith("#") and "=" in s:
            k, v = s.split("=", 1)
            env_map[k.strip()] = v.strip().strip('"').strip("'")

    sandbox_key = load_sandbox_api_key()
    if not sandbox_key:
        print("ERROR: PADDLE_SANDBOX_API_KEY not found in .env (needed as migration source).", file=sys.stderr)
        return 2

    def _is_full_live_key(val: str) -> bool:
        return val.startswith("pdl_live_apikey_") and len(val) >= 60

    live_key = env_map.get("PADDLE_API_KEY", "")
    if not _is_full_live_key(live_key):
        clip = _read_windows_clipboard()
        if _is_full_live_key(clip):
            live_key = clip

    while not _is_full_live_key(live_key):
        input(
            "Copy your LIVE Paddle API key (pdl_live_apikey_..., ~69 chars from vendors.paddle.com) to clipboard,\n"
            "then press ENTER here (or save PADDLE_API_KEY=... in .env and press ENTER): "
        )
        clip = _read_windows_clipboard()
        if _is_full_live_key(clip):
            live_key = clip
        elif os.path.isfile(env_path):
            for line in open(env_path, "r", encoding="utf-8-sig").read().splitlines():
                if line.strip().startswith("PADDLE_API_KEY="):
                    cand = line.split("=", 1)[1].strip().strip('"').strip("'")
                    if _is_full_live_key(cand):
                        live_key = cand

    sbx_client = PaddleApiClient(api_key=sandbox_key, base_url=SANDBOX_API_BASE)
    live_client = PaddleApiClient(api_key=live_key, base_url=LIVE_API_BASE)

    print("[1/5] Migrating catalog (products, prices, discounts) from Sandbox -> Live...")
    mig = migrate_catalog_between_clients(sbx_client, live_client)

    print("[2/5] Replacing Sandbox IDs with Live IDs across codebase...")
    changed_files = replace_catalog_ids_across_codebase(mig["id_mapping"])

    print("[3/5] Creating Live client-side token (live_...)...")
    live_sdk = Client(live_key, options=Options(Environment.PRODUCTION))
    existing_tokens = [t for t in live_sdk.client_tokens.list() if getattr(t, "status", "") == "active" and getattr(t, "name", "") == "moebius-live"]
    ctok = existing_tokens[0] if existing_tokens else live_sdk.client_tokens.create(
        CreateClientToken(name="moebius-live", description="möbius Live PWA & Pricing Client Token")
    )

    env_map["PADDLE_ENV"] = "production"
    env_map["PADDLE_CLIENT_TOKEN"] = ctok.token
    env_map["PADDLE_API_KEY"] = live_key
    with open(env_path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(f"{k}={v}" for k, v in env_map.items()) + "\n")

    print(f"[4/5] Creating Live webhook destination ({webhook_url})...")
    wh_info = ensure_webhook_destination(webhook_url, live_key, live=True)
    sync_paddle_env_js()

    print(f"[5/5] Attempting to set Live Default Payment Link -> {checkout_url} ...")
    code, cbody = _default_transport("PATCH", f"{LIVE_API_BASE}/settings/checkout-url", live_key, {"default_url": checkout_url})
    checkout_url_status = "updated" if code == 200 else f"pending_domain_approval_or_forbidden (HTTP {code}: {json.dumps(cbody.get('error') or cbody)})"

    report = {
        "environment": "production",
        "live_client_token": ctok.token,
        "live_webhook_destination": wh_info,
        "default_payment_link_status": checkout_url_status,
        "updated_files": changed_files,
        "catalog_migration": mig,
    }
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 0


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Provision or migrate möbius catalog in Paddle.")
    parser.add_argument("--sync-billing-js", action="store_true", help="Write Pro price IDs into docs/moebius/tiers.js")
    parser.add_argument("--sync-env", action="store_true", help="Generate docs/moebius/paddle-env.js from .env without calling Paddle API")
    parser.add_argument("--create-webhook", metavar="HTTPS_URL", help="Idempotently create webhook destination and save PADDLE_WEBHOOK_SECRET to .env")
    parser.add_argument("--deploy-fly", action="store_true", help="Validate key, register webhook, import BOM-free Fly secrets, and run fly deploy")
    parser.add_argument("--sync-fly-secrets", action="store_true", help="Register webhook and push updated secrets to already-deployed Fly app in ~3s")
    parser.add_argument("--migrate-live", action="store_true", help="Migrate catalog from Sandbox -> Live, mint live_ token + webhook, and update local code")
    parser.add_argument("--webhook-url", default="https://mbius.fly.dev/api/webhooks/paddle", help="Live webhook destination URL")
    parser.add_argument("--checkout-url", default="https://komplexitaet.online/moebius/pricing/", help="Live default payment link URL")
    args = parser.parse_args(argv)

    if args.migrate_live:
        return migrate_sandbox_to_live(webhook_url=args.webhook_url, checkout_url=args.checkout_url)

    if args.deploy_fly:
        return deploy_to_fly_io(secrets_only=False)
    if args.sync_fly_secrets:
        return deploy_to_fly_io(secrets_only=True)

    if args.sync_env and not args.sync_billing_js and not args.create_webhook:
        written = sync_paddle_env_js()
        print(f"Synced public Paddle client config to {written}")
        return 0

    api_key = load_sandbox_api_key()
    if not api_key:
        print("ERROR: PADDLE_SANDBOX_API_KEY not found in .env or environment.", file=sys.stderr)
        return 2

    if args.create_webhook:
        wh_info = ensure_webhook_destination(args.create_webhook, api_key)
        print(json.dumps(wh_info, indent=2))
        if not args.sync_billing_js:
            return 0

    client = PaddleSandboxClient(api_key=api_key)
    summary = provision_catalog(client)
    if args.sync_billing_js:
        sync_price_ids_to_billing_js(summary["price_ids"])
    if args.sync_env:
        sync_paddle_env_js()

    print(json.dumps(summary, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
