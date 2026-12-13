"""Strict local-only runtime configuration for möbius.

All data storage and processing are restricted exclusively to the local machine
(loopback interfaces `127.0.0.1`, `::1`, `localhost`). Remote database hosts
and external network bindings are rejected.
"""

import ipaddress
import os

LOOPBACK_HOSTS = {"localhost", "127.0.0.1", "::1"}


def assert_local_host(host: str, label: str = "Host") -> str:
    """Ensure a configured host resolves strictly to the local loopback interface."""
    cleaned = (host or "").strip().lower()
    if cleaned in LOOPBACK_HOSTS:
        return cleaned
    try:
        if ipaddress.ip_address(cleaned).is_loopback:
            return cleaned
    except ValueError:
        pass
    raise RuntimeError(
        f"möbius is strictly local-only: {label}='{host}' is not a local loopback address "
        "(allowed: 127.0.0.1, ::1, localhost)."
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
