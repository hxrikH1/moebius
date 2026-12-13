"""Local MySQL / local-file snapshot backup with 14-archive retention (stored locally).

Usage:
    python -m moebius.backup
"""

from __future__ import annotations

import glob
import json
import os
import zipfile
from datetime import datetime

from . import config, db

RETENTION_COUNT = 14


def create_backup() -> str:
    os.makedirs(config.BACKUP_DIR, exist_ok=True)
    stamp = datetime.now().strftime("%Y-%m-%d_%H%M%S")
    archive_path = os.path.join(config.BACKUP_DIR, f"moebius-local-{stamp}.zip")

    payload = {
        "created_at": datetime.now().isoformat(),
        "database": config.DB_NAME,
        "engine": config.DB_ENGINE,
        "host": config.DB_HOST,
        "tables": db.export_all_tables(),
    }

    fd = os.open(archive_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "wb") as f:
        with zipfile.ZipFile(f, "w", zipfile.ZIP_DEFLATED) as zf:
            zf.writestr("moebius_dump.json", json.dumps(payload, indent=2, default=str))
            if os.path.isfile(config.SCHEMA_PATH):
                zf.write(config.SCHEMA_PATH, "schema.sql")

    archives = sorted(glob.glob(os.path.join(config.BACKUP_DIR, "moebius-local-*.zip")))
    for stale in archives[:-RETENTION_COUNT]:
        os.remove(stale)

    print(f"Local backup saved: {archive_path} ({os.path.getsize(archive_path)} bytes)")
    return archive_path


if __name__ == "__main__":
    create_backup()
