"""Strict local-only runtime configuration for möbius.

All data storage and processing are restricted exclusively to the local machine
(loopback interfaces `127.0.0.1`, `::1`, `localhost`). Remote database hosts
and external network bindings are rejected.
"""

import ipaddress
import os

LOOPBACK_HOSTS = {"localhost", "127.0.0.1", "::1"}


def is_cloud_deployment() -> bool:
    """Return True when deployed to a cloud backend (Render, Railway, Fly.io, or explicit cloud mode)."""
    mode = os.environ.get("MOEBIUS_DEPLOYMENT_MODE", "").strip().lower()
    if mode == "cloud":
        return True
    if mode == "local":
        return False
    return any(os.environ.get(k) for k in ("RENDER", "RAILWAY_ENVIRONMENT", "FLY_APP_NAME"))


def assert_local_host(host: str, label: str = "Host") -> str:
    """Ensure a configured host resolves strictly to loopback in local mode, or is non-empty in cloud mode."""
    cleaned = (host or "").strip().lower()
    if is_cloud_deployment():
        if not cleaned:
            raise RuntimeError(f"{label} must not be empty.")
        return cleaned
    if cleaned in LOOPBACK_HOSTS:
        return cleaned
    try:
        if ipaddress.ip_address(cleaned).is_loopback:
            return cleaned
    except ValueError:
        pass
    raise RuntimeError(
        f"möbius local mode is strictly local-only: {label}='{host}' is not a loopback address "
        "(set MOEBIUS_DEPLOYMENT_MODE=cloud when deploying on Render/Railway/Fly.io)."
    )


PACKAGE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(PACKAGE_DIR)
DATA_DIR = os.path.abspath(os.environ.get("MOEBIUS_DATA_DIR", os.path.join(ROOT_DIR, "data")))
SCHEMA_PATH = os.path.join(ROOT_DIR, "schema.sql")

# Local single-user mode is enabled by default on localhost; set MOEBIUS_AUTH=1 to require local login.
REQUIRE_LOCAL_AUTH = os.environ.get("MOEBIUS_AUTH", "0") == "1"
ENABLE_SCHEDULER = os.environ.get("MOEBIUS_SCHEDULER", "1") == "1"

# Database configuration:
# - "mysql" (default): Local MySQL 8.0+ server on 127.0.0.1 / localhost
# - "file": Local JSON file on disk (`data/local_store.json`) when local MySQL is not installed
# - "memory": Ephemeral RAM store for automated unit tests
DB_ENGINE = os.environ.get("MOEBIUS_DB_ENGINE", "mysql").strip().lower()
DB_HOST = assert_local_host(os.environ.get("MOEBIUS_DB_HOST", "127.0.0.1"), "MOEBIUS_DB_HOST")
DB_PORT = int(os.environ.get("MOEBIUS_DB_PORT", "3306"))
DB_USER = os.environ.get("MOEBIUS_DB_USER", "moebius")
DB_PASSWORD = os.environ.get("MOEBIUS_DB_PASSWORD", "")
DB_NAME = os.environ.get("MOEBIUS_DB_NAME", "moebius")
DB_POOL_SIZE = int(os.environ.get("MOEBIUS_DB_POOL_SIZE", "8"))
DB_AUTO_CREATE = os.environ.get("MOEBIUS_DB_AUTO_CREATE", "1") == "1"

LOCAL_FILE_DB_PATH = os.environ.get("MOEBIUS_FILE_DB_PATH", os.path.join(DATA_DIR, "moebius_local.json"))
SECRET_KEY_PATH = os.environ.get("MOEBIUS_SECRET_PATH", os.path.join(DATA_DIR, ".session_secret"))
BACKUP_DIR = os.environ.get("MOEBIUS_BACKUP_DIR", os.path.join(DATA_DIR, "backups"))
TIMEZONE = os.environ.get("MOEBIUS_TIMEZONE", "Europe/Berlin")

MAX_PDF_BYTES = 10_000_000


def _read_dotenv_vars(dotenv_path: str | None = None) -> dict[str, str]:
    """Read key=value pairs from `.env` without printing or mutating unrelated globals."""
    path = dotenv_path or os.path.join(ROOT_DIR, ".env")
    values: dict[str, str] = {}
    if not os.path.isfile(path):
        return values
    try:
        with open(path, "r", encoding="utf-8") as f:
            for raw in f:
                line = raw.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                values[k.strip()] = v.strip().strip('"').strip("'")
    except OSError:
        pass
    return values


def get_paddle_client_config(dotenv_path: str | None = None) -> dict[str, str]:
    """Load public Paddle.js config (`PADDLE_ENV`, `PADDLE_CLIENT_TOKEN`) strictly from env vars.

    Fails loudly if either variable is missing, invalid, or mismatched (`sandbox` requires `test_`,
    `production` requires `live_`). Never reads or returns server-side `pdl_*` secret API keys.
    """
    file_vars = _read_dotenv_vars(dotenv_path)
    raw_env = os.environ.get("PADDLE_ENV")
    if raw_env is None:
        raw_env = file_vars.get("PADDLE_ENV")
    raw_token = os.environ.get("PADDLE_CLIENT_TOKEN")
    if raw_token is None:
        raw_token = file_vars.get("PADDLE_CLIENT_TOKEN")

    env_val = (raw_env or "").strip().lower()
    token_val = (raw_token or "").strip()

    if not env_val:
        raise RuntimeError(
            "PADDLE_ENV is not set. Explicitly set PADDLE_ENV=sandbox or PADDLE_ENV=production in .env."
        )
    if env_val not in ("sandbox", "production"):
        raise RuntimeError(
            f"Invalid PADDLE_ENV='{raw_env}'. Must be 'sandbox' or 'production'."
        )
    if not token_val:
        raise RuntimeError(
            "PADDLE_CLIENT_TOKEN is not set. Set your public client-side token (test_... or live_...) in .env."
        )
    if token_val.startswith("pdl_"):
        raise RuntimeError(
            "Refusing to expose a secret server-side API key (pdl_*) as PADDLE_CLIENT_TOKEN."
        )
    if env_val == "sandbox" and not token_val.startswith("test_"):
        raise RuntimeError(
            "PADDLE_ENV is 'sandbox', so PADDLE_CLIENT_TOKEN must start with 'test_'."
        )
    if env_val == "production" and not token_val.startswith("live_"):
        raise RuntimeError(
            "PADDLE_ENV is 'production', so PADDLE_CLIENT_TOKEN must start with 'live_'."
        )

    return {
        "environment": env_val,
        "clientToken": token_val,
    }


def get_paddle_server_api_key(dotenv_path: str | None = None) -> str:
    """Load the server-side Paddle API key (`pdl_sdbx_apikey_...` or `pdl_live_apikey_...`)."""
    client_cfg = get_paddle_client_config(dotenv_path)
    file_vars = _read_dotenv_vars(dotenv_path)
    if client_cfg["environment"] == "sandbox":
        key = os.environ.get("PADDLE_SANDBOX_API_KEY") or os.environ.get("PADDLE_API_KEY")
        if key is None:
            key = file_vars.get("PADDLE_SANDBOX_API_KEY") or file_vars.get("PADDLE_API_KEY")
    else:
        key = os.environ.get("PADDLE_API_KEY")
        if key is None:
            key = file_vars.get("PADDLE_API_KEY")
    cleaned = (key or "").strip()
    if not cleaned:
        raise RuntimeError(
            "Server-side Paddle API key (PADDLE_SANDBOX_API_KEY / PADDLE_API_KEY) is not set in .env."
        )
    return cleaned


def get_paddle_webhook_secret(dotenv_path: str | None = None) -> str:
    """Load the Paddle webhook notification signing secret (`PADDLE_WEBHOOK_SECRET`, `pdl_ntfset_...`)."""
    file_vars = _read_dotenv_vars(dotenv_path)
    raw = os.environ.get("PADDLE_WEBHOOK_SECRET")
    if raw is None:
        raw = file_vars.get("PADDLE_WEBHOOK_SECRET")
    cleaned = (raw or "").strip()
    if not cleaned:
        raise RuntimeError("PADDLE_WEBHOOK_SECRET is not set in .env.")
    if cleaned.startswith(("pdl_sdbx_apikey_", "pdl_live_apikey_")):
        raise RuntimeError(
            "PADDLE_WEBHOOK_SECRET is set to an API key instead of a webhook signing secret (pdl_ntfset_...)."
        )
    return cleaned


def get_allowed_hosts(dotenv_path: str | None = None) -> set[str]:
    file_vars = _read_dotenv_vars(dotenv_path)
    raw = os.environ.get("MOEBIUS_ALLOWED_HOSTS") or file_vars.get("MOEBIUS_ALLOWED_HOSTS") or (
        "komplexitaet.online,www.komplexitaet.online,localhost,127.0.0.1"
    )
    return {h.strip().lower() for h in raw.split(",") if h.strip()}

