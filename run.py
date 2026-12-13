"""Strict local-only launcher for the möbius PWA.

All HTTP traffic and database storage remain 100% on this computer (`127.0.0.1` / `localhost`).

Examples:
    python run.py                        # Local MySQL 8.0+ on 127.0.0.1:3306 (auto-falls back to local disk file if MySQL is not running)
    python run.py --engine mysql         # Require local MySQL 8.0+ on 127.0.0.1
    python run.py --engine file          # Store data locally on disk in ./data/moebius_local.json
    python run.py --auth                 # Require local username/password sign-in on localhost
"""

from __future__ import annotations

import argparse
import os
import socket


def _local_mysql_reachable(host: str, port: int) -> bool:
    try:
        with socket.create_connection((host, port), timeout=1.0):
            return True
    except OSError:
        return False


def main() -> None:
    from moebius.config import DB_HOST, DB_PORT, assert_local_host, is_cloud_deployment

    cloud = is_cloud_deployment()
    default_host = "0.0.0.0" if cloud else "127.0.0.1"
    default_port = int(os.environ.get("PORT", "8080" if cloud else "8740"))

    parser = argparse.ArgumentParser(description="Start the möbius PWA & Paddle Billing server.")
    parser.add_argument(
        "--host",
        default=default_host,
        help="Bind host (127.0.0.1 in local mode; 0.0.0.0 in cloud mode)",
    )
    parser.add_argument("--port", type=int, default=default_port, help="HTTP port (default: $PORT or 8740)")
    parser.add_argument(
        "--engine",
        choices=["auto", "mysql", "file", "memory"],
        default="auto",
        help="Storage engine: 'mysql', 'file' (./data/moebius_local.json), or 'auto' (default)",
    )
    parser.add_argument("--auth", action="store_true", help="Require account sign-in")
    args = parser.parse_args()

    bind_host = assert_local_host(args.host, "--host")
    assert_local_host(DB_HOST, "MOEBIUS_DB_HOST")

    if args.auth or cloud:
        os.environ["MOEBIUS_AUTH"] = "1"

    chosen_engine = args.engine
    if chosen_engine == "auto":
        env_engine = os.environ.get("MOEBIUS_DB_ENGINE", "").strip().lower()
        if env_engine in ("mysql", "file", "memory"):
            chosen_engine = env_engine
        elif _local_mysql_reachable(DB_HOST, DB_PORT):
            chosen_engine = "mysql"
        else:
            chosen_engine = "file"
            print(
                f"[möbius] Local MySQL not detected on {DB_HOST}:{DB_PORT}; "
                "persisting all data locally on disk in ./data/moebius_local.json."
            )

    os.environ["MOEBIUS_DB_ENGINE"] = chosen_engine
    import moebius.config as cfg

    cfg.DB_ENGINE = chosen_engine
    cfg.REQUIRE_LOCAL_AUTH = os.environ.get("MOEBIUS_AUTH", "0") == "1"

    import uvicorn

    mode_label = "cloud mode" if cloud else "100% local mode"
    print(f"[möbius] {mode_label} active on http://{bind_host}:{args.port} (storage={chosen_engine})")
    uvicorn.run(
        "moebius.main:app",
        host=bind_host,
        port=args.port,
        reload=False,
        proxy_headers=cloud,
        forwarded_allow_ips="*" if cloud else "127.0.0.1",
    )


if __name__ == "__main__":
    main()
