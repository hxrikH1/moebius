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


class PaddleSandboxClient:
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

    def create_product(self, name: str, tax_category: str, description: str, custom_data: Dict[str, str]) -> Dict[str, Any]:
        payload = {
            "name": name,
            "tax_category": tax_category,
            "description": description,
            "custom_data": custom_data,
        }
        return self._request("POST", "/products", payload)["data"]

    def create_price(self, product_id: str, spec: Dict[str, Any]) -> Dict[str, Any]:
        payload: Dict[str, Any] = {
            "product_id": product_id,
            "name": spec["name"],
            "description": spec["description"],
            "unit_price": spec["unit_price"],
            "unit_price_overrides": spec["unit_price_overrides"],
            "custom_data": {"moebius_price_key": spec["key"]},
        }
        if spec.get("billing_cycle"):
            payload["billing_cycle"] = spec["billing_cycle"]
        if spec.get("trial_period"):
            payload["trial_period"] = spec["trial_period"]
        return self._request("POST", "/prices", payload)["data"]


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


def ensure_webhook_destination(destination_url: str, api_key: str) -> Dict[str, Any]:
    """Idempotently create (never delete) the permanent Paddle Sandbox webhook destination
    and write its `endpoint_secret_key` (`pdl_ntfset_...`) into `.env` as `PADDLE_WEBHOOK_SECRET`.
    """
    from paddle_billing import Client, Environment, Options
    from paddle_billing.Entities.Events import EventTypeName
    from paddle_billing.Entities.NotificationSettings import NotificationSettingType
    from paddle_billing.Resources.NotificationSettings.Operations import CreateNotificationSetting

    client = Client(api_key, options=Options(Environment.SANDBOX))
    existing = [n for n in client.notification_settings.list() if n.destination == destination_url]
    if existing:
        ns = existing[0]
        was_created = False
    else:
        ns = client.notification_settings.create(
            CreateNotificationSetting(
                description="möbius Fulfillment Webhook (Sandbox)",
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
    lines = open(env_path, "r", encoding="utf-8").read().splitlines() if os.path.isfile(env_path) else []
    kv = [l for l in lines if not l.startswith("PADDLE_WEBHOOK_SECRET=")]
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


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Provision möbius catalog in Paddle Sandbox.")
    parser.add_argument("--sync-billing-js", action="store_true", help="Write Pro price IDs into docs/moebius/tiers.js")
    parser.add_argument("--sync-env", action="store_true", help="Generate docs/moebius/paddle-env.js from .env without calling Paddle API")
    parser.add_argument("--create-webhook", metavar="HTTPS_URL", help="Idempotently create Sandbox webhook destination and save PADDLE_WEBHOOK_SECRET to .env")
    args = parser.parse_args(argv)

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
