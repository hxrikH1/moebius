"""Strictly local persistence layer: Local MySQL 8.0+ (`127.0.0.1`) + Local Disk JSON fallback.

Guarantees 100% local data storage:
1. Primary engine (`mysql`): connects strictly to loopback MySQL (`127.0.0.1` / `localhost` / `::1`)
   via a thread-safe `PyMySQL` connection pool with request-scoped connection reuse.
2. Zero-daemon local disk fallback (`file`): atomically persists the relational store to a local
   `0600` JSON file (`data/moebius_local.json`) when a local MySQL server is not installed.
3. Unit-test engine (`memory`): isolated in-RAM store for `pytest`.
"""

from __future__ import annotations

import contextvars
import json
import os
import queue
import re
import threading
import time
import uuid
from contextlib import contextmanager
from typing import Any, Dict, Iterable, List, Optional, Set

from . import billing, config

DEFAULT_SETTINGS: Dict[str, Any] = {
    "day_start": "08:00",
    "day_end": "22:00",
    "min_free_minutes": 45,
    "training_duration": 90,
    "notify_enabled": True,
    "push_block": True,
    "push_each": False,
    "lead_club": 30,
    "lead_personal": 15,
    "evening_enabled": True,
    "evening_time": "20:00",
    "upload_enabled": True,
    "upload_time": "18:00",
    "theme": "light",
    "language": "en",
    "active_pdf_profile": "default",
    "pdf_profiles": [],
}

MUTABLE_EVENT_FIELDS = {
    "date",
    "start",
    "end",
    "meet",
    "title",
    "notes",
    "category",
    "end_estimated",
    "hidden",
    "time_modified",
}

_DB_COL_MAP = {
    "id": "id",
    "date": "event_date",
    "start": "start_time",
    "end": "end_time",
    "meet": "meet_time",
    "title": "title",
    "notes": "notes",
    "category": "category",
    "source": "source",
    "half_day": "half_day",
    "end_estimated": "end_estimated",
    "hidden": "hidden",
    "plan_start": "plan_start",
    "time_modified": "time_modified",
    "plan_id": "plan_id",
    "series_id": "series_id",
}

_active_conn: contextvars.ContextVar[Any] = contextvars.ContextVar("moebius_active_conn", default=None)


def new_id() -> str:
    return uuid.uuid4().hex


def _normalize_event_row(row: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "date": row["event_date"],
        "start": row["start_time"],
        "end": row["end_time"],
        "meet": row["meet_time"],
        "title": row["title"],
        "notes": row["notes"] or "",
        "category": row["category"],
        "source": row["source"],
        "half_day": row["half_day"],
        "end_estimated": bool(row["end_estimated"]),
        "hidden": bool(row["hidden"]),
        "plan_start": row["plan_start"],
        "time_modified": bool(row["time_modified"]),
        "plan_id": row["plan_id"],
        "series_id": row.get("series_id"),
    }


def _merge_settings(raw: Any) -> Dict[str, Any]:
    merged = dict(DEFAULT_SETTINGS)
    if not raw:
        return merged
    try:
        parsed = raw if isinstance(raw, dict) else json.loads(raw)
        if isinstance(parsed, dict):
            for key, val in parsed.items():
                if key in DEFAULT_SETTINGS:
                    merged[key] = val
    except (TypeError, ValueError):
        pass
    return merged


# =====================================================================
# Local-Only MySQL Connection Pool
# =====================================================================

class MySQLPool:
    """Thread-safe bounded pool of PyMySQL connections restricted to localhost."""

    def __init__(self) -> None:
        self._pool: "queue.LifoQueue[Any]" = queue.LifoQueue(maxsize=max(2, config.DB_POOL_SIZE))
        self._lock = threading.Lock()

    def _connect(self, include_db: bool = True) -> Any:
        import pymysql
        import pymysql.cursors

        # Re-verify loopback host on every physical socket connection
        local_host = config.assert_local_host(config.DB_HOST, "MOEBIUS_DB_HOST")
        kwargs: Dict[str, Any] = {
            "host": local_host,
            "port": config.DB_PORT,
            "user": config.DB_USER,
            "password": config.DB_PASSWORD,
            "charset": "utf8mb4",
            "autocommit": False,
            "connect_timeout": 10,
            "read_timeout": 30,
            "write_timeout": 30,
            "cursorclass": pymysql.cursors.DictCursor,
        }
        if include_db:
            kwargs["database"] = config.DB_NAME
        return pymysql.connect(**kwargs)

    def ensure_database(self) -> None:
        if not config.DB_AUTO_CREATE:
            return
        safe_db = re.sub(r"[^A-Za-z0-9_]", "", config.DB_NAME)
        if not safe_db:
            raise ValueError("Invalid MOEBIUS_DB_NAME")
        con = self._connect(include_db=False)
        try:
            with con.cursor() as cur:
                cur.execute(
                    f"CREATE DATABASE IF NOT EXISTS `{safe_db}` "
                    "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
                )
            con.commit()
        finally:
            con.close()

    def acquire(self) -> Any:
        try:
            con = self._pool.get_nowait()
            con.ping(reconnect=True)
            return con
        except queue.Empty:
            return self._connect(include_db=True)
        except Exception:
            try:
                con.close()
            except Exception:
                pass
            return self._connect(include_db=True)

    def release(self, con: Any) -> None:
        try:
            self._pool.put_nowait(con)
        except queue.Full:
            try:
                con.close()
            except Exception:
                pass

    def close_all(self) -> None:
        while True:
            try:
                con = self._pool.get_nowait()
                con.close()
            except queue.Empty:
                break
            except Exception:
                pass


_pool = MySQLPool()


# =====================================================================
# Local Store (used for `file` local-disk persistence and `memory` tests)
# =====================================================================

class _LocalStore:
    def __init__(self) -> None:
        self.lock = threading.RLock()
        self.reset()

    def reset(self) -> None:
        with self.lock:
            self.next_user_id = 1
            self.next_sort = 1
            self.users: Dict[int, Dict[str, Any]] = {}
            self.plans: Dict[str, Dict[str, Any]] = {}
            self.events: Dict[str, Dict[str, Any]] = {}
            self.todos: Dict[str, Dict[str, Any]] = {}
            self.local_notifs: Dict[str, Dict[str, Any]] = {}
            self.sent: Dict[tuple, float] = {}
            self.muted: Set[tuple] = set()
            self.attempts: List[tuple] = []
            self.customers: Dict[str, Dict[str, Any]] = {}
            self.subscriptions: Dict[str, Dict[str, Any]] = {}

    def load_from_disk(self, path: str) -> None:
        with self.lock:
            if not os.path.isfile(path):
                return
            with open(path, "r", encoding="utf-8") as f:
                raw = json.load(f)
            self.next_user_id = int(raw.get("next_user_id", 1))
            self.next_sort = int(raw.get("next_sort", 1))
            self.users = {int(k): v for k, v in raw.get("users", {}).items()}
            self.plans = dict(raw.get("plans", {}))
            self.events = dict(raw.get("events", {}))
            self.todos = dict(raw.get("todos", {}))
            self.local_notifs = dict(raw.get("local_notifs", {}))
            self.sent = {(int(item[0]), item[1]): float(item[2]) for item in raw.get("sent", [])}
            self.muted = {(int(item[0]), item[1]) for item in raw.get("muted", [])}
            self.customers = dict(raw.get("customers", {}))
            self.subscriptions = dict(raw.get("subscriptions", {}))

    def flush_to_disk(self) -> None:
        if config.DB_ENGINE != "file":
            return
        with self.lock:
            path = os.path.abspath(config.LOCAL_FILE_DB_PATH)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            tmp_path = path + ".tmp"
            payload = {
                "next_user_id": self.next_user_id,
                "next_sort": self.next_sort,
                "users": {str(k): v for k, v in self.users.items()},
                "plans": self.plans,
                "events": self.events,
                "todos": self.todos,
                "local_notifs": self.local_notifs,
                "sent": [[k[0], k[1], ts] for k, ts in self.sent.items()],
                "muted": [[k[0], k[1]] for k in self.muted],
                "customers": self.customers,
                "subscriptions": self.subscriptions,
            }
            fd = os.open(tmp_path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(payload, f, ensure_ascii=False, indent=2)
            os.replace(tmp_path, path)


_local = _LocalStore()


def is_embedded_engine() -> bool:
    return config.DB_ENGINE in ("memory", "file")


@contextmanager
def connection():
    """Yield a pooled local MySQL connection, reusing the active request connection if open."""
    if is_embedded_engine():
        yield None
        return

    existing = _active_conn.get()
    if existing is not None:
        yield existing
        return

    con = _pool.acquire()
    token = _active_conn.set(con)
    try:
        yield con
        con.commit()
    except Exception:
        try:
            con.rollback()
        except Exception:
            pass
        raise
    finally:
        _active_conn.reset(token)
        _pool.release(con)


@contextmanager
def request_session():
    with connection() as con:
        yield con


def parse_schema_statements(sql_text: str) -> List[str]:
    cleaned = "\n".join(
        line for line in sql_text.splitlines() if not line.strip().startswith("--")
    )
    return [stmt.strip() for stmt in cleaned.split(";") if stmt.strip()]


def init_db() -> None:
    """Initialize local database schema and ensure local default user (id=1) exists."""
    if is_embedded_engine():
        with _local.lock:
            if config.DB_ENGINE == "file":
                _local.load_from_disk(os.path.abspath(config.LOCAL_FILE_DB_PATH))
            if 1 not in _local.users:
                _local.users[1] = {
                    "id": 1,
                    "username": "local",
                    "display_name": "Local Athlete",
                    "pw_hash": "",
                    "token_version": 1,
                    "account_tier": "standard",
                    "paddle_customer_id": None,
                    "paddle_subscription_id": None,
                    "paddle_transaction_id": None,
                    "pro_activated_at": None,
                    "settings": json.dumps(DEFAULT_SETTINGS),
                    "created_at": time.time(),
                }
                _local.next_user_id = max(_local.next_user_id, 2)
                _local.flush_to_disk()
        return

    config.assert_local_host(config.DB_HOST, "MOEBIUS_DB_HOST")
    _pool.ensure_database()
    with open(config.SCHEMA_PATH, "r", encoding="utf-8") as f:
        statements = parse_schema_statements(f.read())
    with connection() as con:
        with con.cursor() as cur:
            for stmt in statements:
                cur.execute(stmt)
            cur.execute(
                "INSERT IGNORE INTO users (id, username, display_name, pw_hash, token_version, settings, created_at) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s)",
                (1, "local", "Local Athlete", "", 1, json.dumps(DEFAULT_SETTINGS), time.time()),
            )


def reset_memory_db() -> None:
    _local.reset()
    init_db()


def health_check() -> bool:
    if is_embedded_engine():
        return True
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("SELECT 1 AS ok")
            row = cur.fetchone()
            return bool(row and row.get("ok") == 1)


def close_pool() -> None:
    if not is_embedded_engine():
        _pool.close_all()


# =====================================================================
# Users & Local Authentication
# =====================================================================

def get_user_by_id(user_id: int) -> Optional[Dict[str, Any]]:
    if is_embedded_engine():
        with _local.lock:
            u = _local.users.get(user_id)
            return dict(u) if u else None
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("SELECT * FROM users WHERE id = %s", (user_id,))
            row = cur.fetchone()
            return dict(row) if row else None


def get_user_by_username(username: str, require_password: bool = True) -> Optional[Dict[str, Any]]:
    uname = username.strip().lower()
    if is_embedded_engine():
        with _local.lock:
            for u in _local.users.values():
                if u["username"] == uname and (not require_password or u["pw_hash"] != ""):
                    return dict(u)
            return None
    with connection() as con:
        with con.cursor() as cur:
            if require_password:
                cur.execute("SELECT * FROM users WHERE username = %s AND pw_hash <> ''", (uname,))
            else:
                cur.execute("SELECT * FROM users WHERE username = %s", (uname,))
            row = cur.fetchone()
            return dict(row) if row else None


def list_users(only_authenticated: bool = False) -> List[Dict[str, Any]]:
    if is_embedded_engine():
        with _local.lock:
            return [
                dict(u)
                for u in sorted(_local.users.values(), key=lambda x: x["id"])
                if not only_authenticated or u["pw_hash"] != ""
            ]
    with connection() as con:
        with con.cursor() as cur:
            if only_authenticated:
                cur.execute("SELECT id, username, display_name, token_version FROM users WHERE pw_hash <> '' ORDER BY id")
            else:
                cur.execute("SELECT id, username, display_name, token_version FROM users ORDER BY id")
            return [dict(r) for r in cur.fetchall()]


def list_user_ids() -> List[int]:
    return [u["id"] for u in list_users(only_authenticated=False)]


def create_user(username: str, display_name: str, pw_hash: str) -> int:
    uname = username.strip().lower()
    now = time.time()
    if is_embedded_engine():
        with _local.lock:
            if any(u["username"] == uname for u in _local.users.values()):
                raise ValueError("Username already exists")
            uid = _local.next_user_id
            _local.next_user_id += 1
            _local.users[uid] = {
                "id": uid,
                "username": uname,
                "display_name": display_name,
                "pw_hash": pw_hash,
                "token_version": 1,
                "account_tier": "standard",
                "paddle_customer_id": None,
                "paddle_subscription_id": None,
                "paddle_transaction_id": None,
                "pro_activated_at": None,
                "settings": json.dumps(DEFAULT_SETTINGS),
                "created_at": now,
            }
            _local.flush_to_disk()
            return uid
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(
                "INSERT INTO users (username, display_name, pw_hash, token_version, settings, created_at) "
                "VALUES (%s, %s, %s, 1, %s, %s)",
                (uname, display_name, pw_hash, json.dumps(DEFAULT_SETTINGS), now),
            )
            return int(cur.lastrowid)


def get_user_tier(user_id: int) -> str:
    u = get_user_by_id(user_id)
    if not u:
        return "standard"
    cid = u.get("paddle_customer_id")
    if cid:
        subs = list_subscriptions_for_customer(str(cid))
        if subs:
            return "pro" if any(billing.subscription_grants_pro_access(s) for s in subs) else "standard"
    return "pro" if str(u.get("account_tier") or "standard").lower() == "pro" else "standard"


def set_user_tier(
    user_id: int,
    tier: str,
    paddle_customer_id: Optional[str] = None,
    paddle_subscription_id: Optional[str] = None,
    paddle_transaction_id: Optional[str] = None,
) -> str:
    norm = "pro" if (tier or "").strip().lower() == "pro" else "standard"
    activated_at = time.time() if norm == "pro" else None
    if is_embedded_engine():
        with _local.lock:
            u = _local.users.get(user_id)
            if u:
                u["account_tier"] = norm
                if paddle_customer_id is not None:
                    u["paddle_customer_id"] = paddle_customer_id
                if paddle_subscription_id is not None:
                    u["paddle_subscription_id"] = paddle_subscription_id
                if paddle_transaction_id is not None:
                    u["paddle_transaction_id"] = paddle_transaction_id
                u["pro_activated_at"] = activated_at
                _local.flush_to_disk()
        return norm
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(
                "UPDATE users SET account_tier = %s, "
                "paddle_customer_id = COALESCE(%s, paddle_customer_id), "
                "paddle_subscription_id = COALESCE(%s, paddle_subscription_id), "
                "paddle_transaction_id = COALESCE(%s, paddle_transaction_id), "
                "pro_activated_at = %s WHERE id = %s",
                (norm, paddle_customer_id, paddle_subscription_id, paddle_transaction_id, activated_at, user_id),
            )
    return norm


def update_user_password(user_id: int, pw_hash: str) -> int:
    if is_embedded_engine():
        with _local.lock:
            u = _local.users.get(user_id)
            if not u:
                return 0
            u["pw_hash"] = pw_hash
            u["token_version"] = int(u.get("token_version", 1)) + 1
            _local.flush_to_disk()
            return u["token_version"]
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(
                "UPDATE users SET pw_hash = %s, token_version = token_version + 1 WHERE id = %s",
                (pw_hash, user_id),
            )
            cur.execute("SELECT token_version FROM users WHERE id = %s", (user_id,))
            row = cur.fetchone()
            return int(row["token_version"]) if row else 0


def delete_user(user_id: int) -> bool:
    if is_embedded_engine():
        with _local.lock:
            if user_id not in _local.users:
                return False
            del _local.users[user_id]
            _local.plans = {k: v for k, v in _local.plans.items() if v["user_id"] != user_id}
            _local.events = {k: v for k, v in _local.events.items() if v["user_id"] != user_id}
            _local.todos = {k: v for k, v in _local.todos.items() if v["user_id"] != user_id}
            _local.local_notifs = {k: v for k, v in _local.local_notifs.items() if v["user_id"] != user_id}
            _local.sent = {k: v for k, v in _local.sent.items() if k[0] != user_id}
            _local.muted = {k for k in _local.muted if k[0] != user_id}
            _local.flush_to_disk()
            return True
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("DELETE FROM users WHERE id = %s", (user_id,))
            return cur.rowcount > 0


def count_login_attempts(attempt_key: str, window_seconds: int = 600) -> int:
    cutoff = time.time() - window_seconds
    if is_embedded_engine():
        with _local.lock:
            _local.attempts = [(k, ts) for k, ts in _local.attempts if ts >= cutoff]
            return sum(1 for k, _ in _local.attempts if k == attempt_key)
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("DELETE FROM login_attempts WHERE attempted_at < %s", (cutoff,))
            cur.execute("SELECT COUNT(*) AS cnt FROM login_attempts WHERE attempt_key = %s", (attempt_key,))
            row = cur.fetchone()
            return int(row["cnt"]) if row else 0


def record_login_attempt(attempt_key: str) -> None:
    now = time.time()
    if is_embedded_engine():
        with _local.lock:
            _local.attempts.append((attempt_key, now))
        return
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(
                "INSERT INTO login_attempts (attempt_key, attempted_at) VALUES (%s, %s)",
                (attempt_key, now),
            )


def get_settings(user_id: int) -> Dict[str, Any]:
    if is_embedded_engine():
        with _local.lock:
            u = _local.users.get(user_id)
            return _merge_settings(u["settings"] if u else None)
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("SELECT settings FROM users WHERE id = %s", (user_id,))
            row = cur.fetchone()
            return _merge_settings(row["settings"] if row else None)


def save_settings(user_id: int, settings: Dict[str, Any]) -> Dict[str, Any]:
    clean = _merge_settings(settings)
    payload = json.dumps(clean)
    if is_embedded_engine():
        with _local.lock:
            if user_id in _local.users:
                _local.users[user_id]["settings"] = payload
                _local.flush_to_disk()
        return clean
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("UPDATE users SET settings = %s WHERE id = %s", (payload, user_id))
    return clean


# =====================================================================
# Events
# =====================================================================

def list_events(user_id: int, date_from: Optional[str] = None, date_to: Optional[str] = None) -> List[Dict[str, Any]]:
    low = date_from or "0000-00-00"
    high = date_to or "9999-12-31"
    if is_embedded_engine():
        with _local.lock:
            items = [
                v for v in _local.events.values()
                if v["user_id"] == user_id and low <= v["event_date"] <= high
            ]
            items.sort(key=lambda r: (r["event_date"], r["start_time"] is None, r["start_time"] or "", r["sort_order"]))
            return [_normalize_event_row(r) for r in items]
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(
                "SELECT * FROM events WHERE user_id = %s AND event_date >= %s AND event_date <= %s "
                "ORDER BY event_date ASC, (start_time IS NULL) ASC, start_time ASC, sort_order ASC, id ASC",
                (user_id, low, high),
            )
            return [_normalize_event_row(r) for r in cur.fetchall()]


def get_event(user_id: int, event_id: str) -> Optional[Dict[str, Any]]:
    if is_embedded_engine():
        with _local.lock:
            r = _local.events.get(event_id)
            if not r or r["user_id"] != user_id:
                return None
            return _normalize_event_row(r)
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("SELECT * FROM events WHERE user_id = %s AND id = %s", (user_id, event_id))
            row = cur.fetchone()
            return _normalize_event_row(row) if row else None


def _prepare_event_record(user_id: int, data: Dict[str, Any], sort_order: int = 0) -> Dict[str, Any]:
    return {
        "id": data.get("id") or new_id(),
        "user_id": user_id,
        "event_date": data["date"],
        "start_time": data.get("start"),
        "end_time": data.get("end"),
        "meet_time": data.get("meet"),
        "title": data["title"],
        "notes": data.get("notes") or "",
        "category": data.get("category") or "personal",
        "source": data.get("source") or "personal",
        "half_day": data.get("half_day"),
        "end_estimated": int(bool(data.get("end_estimated", False))),
        "hidden": int(bool(data.get("hidden", False))),
        "plan_start": data.get("plan_start"),
        "time_modified": int(bool(data.get("time_modified", False))),
        "plan_id": data.get("plan_id"),
        "series_id": data.get("series_id"),
        "sort_order": sort_order,
    }


def _insert_event_cur(cur: Any, user_id: int, data: Dict[str, Any], sort_order: int = 0) -> str:
    rec = _prepare_event_record(user_id, data, sort_order=sort_order)
    cur.execute(
        "INSERT INTO events "
        "(id, user_id, event_date, start_time, end_time, meet_time, title, notes, category, source, "
        "half_day, end_estimated, hidden, plan_start, time_modified, plan_id, series_id, sort_order) "
        "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
        (
            rec["id"],
            rec["user_id"],
            rec["event_date"],
            rec["start_time"],
            rec["end_time"],
            rec["meet_time"],
            rec["title"],
            rec["notes"],
            rec["category"],
            rec["source"],
            rec["half_day"],
            rec["end_estimated"],
            rec["hidden"],
            rec["plan_start"],
            rec["time_modified"],
            rec["plan_id"],
            rec["series_id"],
            rec["sort_order"],
        ),
    )
    return rec["id"]


def create_event(user_id: int, data: Dict[str, Any]) -> str:
    if is_embedded_engine():
        with _local.lock:
            order = _local.next_sort
            _local.next_sort += 1
            rec = _prepare_event_record(user_id, data, sort_order=order)
            _local.events[rec["id"]] = rec
            _local.flush_to_disk()
            return rec["id"]
    with connection() as con:
        with con.cursor() as cur:
            return _insert_event_cur(cur, user_id, data)


def create_events_bulk(user_id: int, items: List[Dict[str, Any]]) -> List[str]:
    ids: List[str] = []
    if is_embedded_engine():
        with _local.lock:
            for item in items:
                order = _local.next_sort
                _local.next_sort += 1
                rec = _prepare_event_record(user_id, item, sort_order=order)
                _local.events[rec["id"]] = rec
                ids.append(rec["id"])
            _local.flush_to_disk()
        return ids
    with connection() as con:
        with con.cursor() as cur:
            for idx, item in enumerate(items):
                ids.append(_insert_event_cur(cur, user_id, item, sort_order=idx))
    return ids


def update_event(user_id: int, event_id: str, changes: Dict[str, Any]) -> bool:
    filtered = {k: v for k, v in changes.items() if k in MUTABLE_EVENT_FIELDS}
    if not filtered:
        return False
    for bfield in ("end_estimated", "hidden", "time_modified"):
        if bfield in filtered:
            filtered[bfield] = int(bool(filtered[bfield]))
    if is_embedded_engine():
        with _local.lock:
            rec = _local.events.get(event_id)
            if not rec or rec["user_id"] != user_id:
                return False
            for k, v in filtered.items():
                rec[_DB_COL_MAP[k]] = v
            _local.flush_to_disk()
            return True
    assignments = ", ".join(f"{_DB_COL_MAP[k]} = %s" for k in filtered)
    params = list(filtered.values()) + [user_id, event_id]
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(f"UPDATE events SET {assignments} WHERE user_id = %s AND id = %s", params)
            return cur.rowcount > 0


def delete_event(user_id: int, event_id: str) -> int:
    if is_embedded_engine():
        with _local.lock:
            rec = _local.events.get(event_id)
            if not rec or rec["user_id"] != user_id:
                return 0
            del _local.events[event_id]
            _local.flush_to_disk()
            return 1
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("DELETE FROM events WHERE user_id = %s AND id = %s", (user_id, event_id))
            return cur.rowcount


def delete_series(user_id: int, series_id: str) -> int:
    if is_embedded_engine():
        with _local.lock:
            remove = [eid for eid, r in _local.events.items() if r["user_id"] == user_id and r.get("series_id") == series_id]
            for eid in remove:
                del _local.events[eid]
            if remove:
                _local.flush_to_disk()
            return len(remove)
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("DELETE FROM events WHERE user_id = %s AND series_id = %s", (user_id, series_id))
            return cur.rowcount


# =====================================================================
# Weekly Plans & Muted Titles
# =====================================================================

def list_plans(user_id: int) -> List[Dict[str, Any]]:
    if is_embedded_engine():
        with _local.lock:
            plans = [dict(p) for p in _local.plans.values() if p["user_id"] == user_id]
            for p in plans:
                p["visible_count"] = sum(
                    1 for e in _local.events.values()
                    if e["plan_id"] == p["id"] and not e["hidden"]
                )
            plans.sort(key=lambda p: p["monday"], reverse=True)
            return plans
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(
                "SELECT p.*, "
                "(SELECT COUNT(*) FROM events e WHERE e.plan_id = p.id AND e.hidden = 0) AS visible_count "
                "FROM plans p WHERE p.user_id = %s ORDER BY p.monday DESC",
                (user_id,),
            )
            rows = []
            for r in cur.fetchall():
                d = dict(r)
                d["visible_count"] = int(d.get("visible_count") or 0)
                rows.append(d)
            return rows


def get_plan_by_monday(user_id: int, monday: str) -> Optional[Dict[str, Any]]:
    if is_embedded_engine():
        with _local.lock:
            for p in _local.plans.values():
                if p["user_id"] == user_id and p["monday"] == monday:
                    return dict(p)
            return None
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("SELECT * FROM plans WHERE user_id = %s AND monday = %s", (user_id, monday))
            row = cur.fetchone()
            return dict(row) if row else None


def replace_plan(user_id: int, plan_meta: Dict[str, Any], events: List[Dict[str, Any]]) -> str:
    plan_id = new_id()
    if is_embedded_engine():
        with _local.lock:
            old = [pid for pid, p in _local.plans.items() if p["user_id"] == user_id and p["monday"] == plan_meta["monday"]]
            for pid in old:
                _local.events = {eid: e for eid, e in _local.events.items() if e["plan_id"] != pid}
                del _local.plans[pid]
            _local.plans[plan_id] = {
                "id": plan_id,
                "user_id": user_id,
                "monday": plan_meta["monday"],
                "iso_week": int(plan_meta["iso_week"]),
                "iso_year": int(plan_meta["iso_year"]),
                "season": plan_meta.get("season"),
                "filename": plan_meta.get("filename") or "",
                "uploaded_at": plan_meta["uploaded_at"],
            }
            for item in events:
                order = _local.next_sort
                _local.next_sort += 1
                rec = _prepare_event_record(
                    user_id,
                    dict(item, id=None, plan_id=plan_id, source="plan"),
                    sort_order=order,
                )
                _local.events[rec["id"]] = rec
            _local.flush_to_disk()
        return plan_id

    with connection() as con:
        with con.cursor() as cur:
            cur.execute("SELECT id FROM plans WHERE user_id = %s AND monday = %s", (user_id, plan_meta["monday"]))
            existing = cur.fetchone()
            if existing:
                cur.execute("DELETE FROM plans WHERE id = %s", (existing["id"],))
            cur.execute(
                "INSERT INTO plans (id, user_id, monday, iso_week, iso_year, season, filename, uploaded_at) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                (
                    plan_id,
                    user_id,
                    plan_meta["monday"],
                    int(plan_meta["iso_week"]),
                    int(plan_meta["iso_year"]),
                    plan_meta.get("season"),
                    plan_meta.get("filename") or "",
                    plan_meta["uploaded_at"],
                ),
            )
            for idx, item in enumerate(events):
                _insert_event_cur(cur, user_id, dict(item, id=None, plan_id=plan_id, source="plan"), sort_order=idx)
    return plan_id


def delete_plan(user_id: int, plan_id: str) -> int:
    if is_embedded_engine():
        with _local.lock:
            p = _local.plans.get(plan_id)
            if not p or p["user_id"] != user_id:
                return 0
            _local.events = {eid: e for eid, e in _local.events.items() if e["plan_id"] != plan_id}
            del _local.plans[plan_id]
            _local.flush_to_disk()
            return 1
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("DELETE FROM plans WHERE user_id = %s AND id = %s", (user_id, plan_id))
            return cur.rowcount


def get_muted_titles(user_id: int) -> Set[str]:
    if is_embedded_engine():
        with _local.lock:
            return {key for uid, key in _local.muted if uid == user_id}
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("SELECT title_key FROM muted_titles WHERE user_id = %s", (user_id,))
            return {r["title_key"] for r in cur.fetchall()}


def update_muted_titles(user_id: int, enabled_keys: Iterable[str], muted_keys: Iterable[str]) -> None:
    en = list(enabled_keys)
    mu = list(muted_keys)
    if is_embedded_engine():
        with _local.lock:
            for k in en:
                _local.muted.discard((user_id, k))
            for k in mu:
                _local.muted.add((user_id, k))
            _local.flush_to_disk()
        return
    with connection() as con:
        with con.cursor() as cur:
            if en:
                cur.executemany(
                    "DELETE FROM muted_titles WHERE user_id = %s AND title_key = %s",
                    [(user_id, k) for k in en],
                )
            if mu:
                cur.executemany(
                    "INSERT IGNORE INTO muted_titles (user_id, title_key) VALUES (%s, %s)",
                    [(user_id, k) for k in mu],
                )


# =====================================================================
# To-dos
# =====================================================================

def list_todos(user_id: int) -> List[Dict[str, Any]]:
    if is_embedded_engine():
        with _local.lock:
            items = [dict(t) for t in _local.todos.values() if t["user_id"] == user_id]
            items.sort(key=lambda t: (bool(t["done"]), t["created_at"]))
            return [
                {
                    "id": t["id"],
                    "text": t["text"],
                    "date": t["due_date"],
                    "done": bool(t["done"]),
                    "done_at": t["done_at"],
                    "created_at": t["created_at"],
                }
                for t in items
            ]
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(
                "SELECT id, text, due_date, done, done_at, created_at FROM todos "
                "WHERE user_id = %s ORDER BY done ASC, created_at ASC",
                (user_id,),
            )
            return [
                {
                    "id": r["id"],
                    "text": r["text"],
                    "date": r["due_date"],
                    "done": bool(r["done"]),
                    "done_at": r["done_at"],
                    "created_at": r["created_at"],
                }
                for r in cur.fetchall()
            ]


def create_todo(user_id: int, text: str, due_date: Optional[str]) -> str:
    tid = new_id()
    now = time.time()
    if is_embedded_engine():
        with _local.lock:
            _local.todos[tid] = {
                "id": tid,
                "user_id": user_id,
                "text": text,
                "due_date": due_date,
                "done": 0,
                "done_at": None,
                "created_at": now,
            }
            _local.flush_to_disk()
        return tid
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(
                "INSERT INTO todos (id, user_id, text, due_date, done, done_at, created_at) "
                "VALUES (%s, %s, %s, %s, 0, NULL, %s)",
                (tid, user_id, text, due_date, now),
            )
    return tid


def update_todo(user_id: int, todo_id: str, changes: Dict[str, Any]) -> int:
    col_map = {"text": "text", "date": "due_date", "done": "done", "done_at": "done_at"}
    filtered = {col_map[k]: v for k, v in changes.items() if k in col_map}
    if not filtered:
        return 0
    if "done" in filtered:
        filtered["done"] = int(bool(filtered["done"]))
    if is_embedded_engine():
        with _local.lock:
            rec = _local.todos.get(todo_id)
            if not rec or rec["user_id"] != user_id:
                return 0
            rec.update(filtered)
            _local.flush_to_disk()
            return 1
    assignments = ", ".join(f"{col} = %s" for col in filtered)
    params = list(filtered.values()) + [user_id, todo_id]
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(f"UPDATE todos SET {assignments} WHERE user_id = %s AND id = %s", params)
            return cur.rowcount


def delete_todo(user_id: int, todo_id: str) -> int:
    if is_embedded_engine():
        with _local.lock:
            rec = _local.todos.get(todo_id)
            if not rec or rec["user_id"] != user_id:
                return 0
            del _local.todos[todo_id]
            _local.flush_to_disk()
            return 1
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("DELETE FROM todos WHERE user_id = %s AND id = %s", (user_id, todo_id))
            return cur.rowcount


# =====================================================================
# 100% Local Notifications Queue (Zero External Push Servers)
# =====================================================================

def enqueue_local_notification(user_id: int, title: str, body: str, tag: str = "moebius") -> str:
    nid = new_id()
    now = time.time()
    cutoff = now - 7 * 86400
    if is_embedded_engine():
        with _local.lock:
            _local.local_notifs[nid] = {
                "id": nid,
                "user_id": user_id,
                "title": title[:200],
                "body": body[:500],
                "tag": tag[:190],
                "delivered": 0,
                "created_at": now,
            }
            _local.local_notifs = {
                k: v for k, v in _local.local_notifs.items() if v["created_at"] >= cutoff
            }
            _local.flush_to_disk()
        return nid
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(
                "INSERT INTO local_notifications (id, user_id, title, body, tag, delivered, created_at) "
                "VALUES (%s, %s, %s, %s, %s, 0, %s)",
                (nid, user_id, title[:200], body[:500], tag[:190], now),
            )
            cur.execute("DELETE FROM local_notifications WHERE created_at < %s", (cutoff,))
    return nid


def pop_pending_notifications(user_id: int) -> List[Dict[str, Any]]:
    """Fetch and atomically mark pending local notifications as delivered."""
    if is_embedded_engine():
        with _local.lock:
            pending = [
                dict(n)
                for n in sorted(_local.local_notifs.values(), key=lambda x: x["created_at"])
                if n["user_id"] == user_id and not n["delivered"]
            ]
            for n in pending:
                _local.local_notifs[n["id"]]["delivered"] = 1
            if pending:
                _local.flush_to_disk()
            return [
                {"id": n["id"], "title": n["title"], "body": n["body"], "tag": n["tag"]}
                for n in pending
            ]
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(
                "SELECT id, title, body, tag FROM local_notifications "
                "WHERE user_id = %s AND delivered = 0 ORDER BY created_at ASC",
                (user_id,),
            )
            rows = [dict(r) for r in cur.fetchall()]
            if rows:
                cur.executemany(
                    "UPDATE local_notifications SET delivered = 1 WHERE id = %s",
                    [(r["id"],) for r in rows],
                )
            return rows


def was_notification_sent(user_id: int, notif_key: str) -> bool:
    if is_embedded_engine():
        with _local.lock:
            return (user_id, notif_key) in _local.sent
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(
                "SELECT 1 AS ok FROM sent_notifications WHERE user_id = %s AND notif_key = %s",
                (user_id, notif_key),
            )
            return cur.fetchone() is not None


def mark_notification_sent(user_id: int, notif_key: str) -> None:
    now = time.time()
    cutoff = now - 30 * 86400
    if is_embedded_engine():
        with _local.lock:
            _local.sent[(user_id, notif_key)] = now
            _local.sent = {k: ts for k, ts in _local.sent.items() if ts >= cutoff}
            _local.flush_to_disk()
        return
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(
                "INSERT IGNORE INTO sent_notifications (user_id, notif_key, sent_at) VALUES (%s, %s, %s)",
                (user_id, notif_key, now),
            )
            cur.execute("DELETE FROM sent_notifications WHERE sent_at < %s", (cutoff,))


def export_all_tables() -> Dict[str, List[Dict[str, Any]]]:
    tables = [
        "users",
        "plans",
        "events",
        "todos",
        "local_notifications",
        "sent_notifications",
        "muted_titles",
        "customers",
        "subscriptions",
    ]
    if is_embedded_engine():
        with _local.lock:
            return {
                "users": list(_local.users.values()),
                "plans": list(_local.plans.values()),
                "events": list(_local.events.values()),
                "todos": list(_local.todos.values()),
                "local_notifications": list(_local.local_notifs.values()),
                "sent_notifications": [
                    {"user_id": k[0], "notif_key": k[1], "sent_at": ts} for k, ts in _local.sent.items()
                ],
                "muted_titles": [
                    {"user_id": k[0], "title_key": k[1]} for k in _local.muted
                ],
                "customers": list(_local.customers.values()),
                "subscriptions": list(_local.subscriptions.values()),
            }
    snapshot: Dict[str, List[Dict[str, Any]]] = {}
    with connection() as con:
        with con.cursor() as cur:
            for tbl in tables:
                cur.execute(f"SELECT * FROM `{tbl}`")
                snapshot[tbl] = [dict(r) for r in cur.fetchall()]
    return snapshot


# =====================================================================
# Mirrored Paddle Customers & Subscriptions (Idempotent & Out-of-Order Safe)
# =====================================================================

def _now_iso() -> str:
    return time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime())


def get_customer(customer_id: str) -> Optional[Dict[str, Any]]:
    cid = (customer_id or "").strip()
    if not cid:
        return None
    if is_embedded_engine():
        with _local.lock:
            rec = _local.customers.get(cid)
            return dict(rec) if rec else None
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("SELECT * FROM customers WHERE customer_id = %s", (cid,))
            row = cur.fetchone()
            return dict(row) if row else None


def get_customer_by_email(email: str) -> Optional[Dict[str, Any]]:
    norm_email = (email or "").strip().lower()
    if not norm_email:
        return None
    if is_embedded_engine():
        with _local.lock:
            for rec in _local.customers.values():
                if (rec.get("email") or "").lower() == norm_email:
                    return dict(rec)
            return None
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("SELECT * FROM customers WHERE LOWER(email) = %s LIMIT 1", (norm_email,))
            row = cur.fetchone()
            return dict(row) if row else None


def upsert_customer(
    customer_id: str,
    email: str,
    event_at: Optional[str] = None,
) -> Dict[str, Any]:
    """Idempotently upsert a Paddle customer row, guarding against stale out-of-order deliveries."""
    cid = (customer_id or "").strip()
    if not cid:
        raise ValueError("customer_id is required")
    norm_email = (email or "").strip().lower()
    now_str = _now_iso()

    existing = get_customer(cid)
    if existing:
        prev_evt = existing.get("last_event_at")
        if prev_evt and event_at and event_at < prev_evt and existing.get("email"):
            return existing
        final_email = norm_email if norm_email else (existing.get("email") or "")
        final_evt = max(filter(None, [prev_evt, event_at]), default=None)
    else:
        final_email = norm_email
        final_evt = event_at

    if is_embedded_engine():
        with _local.lock:
            created_str = existing["created_at"] if existing else now_str
            rec = {
                "customer_id": cid,
                "email": final_email,
                "last_event_at": final_evt,
                "created_at": created_str,
                "updated_at": now_str,
            }
            _local.customers[cid] = rec
            _local.flush_to_disk()
    else:
        with connection() as con:
            with con.cursor() as cur:
                cur.execute(
                    "INSERT INTO customers (customer_id, email, last_event_at) "
                    "VALUES (%s, %s, %s) "
                    "ON DUPLICATE KEY UPDATE email = VALUES(email), last_event_at = VALUES(last_event_at)",
                    (cid, final_email, final_evt),
                )

    link_user_to_paddle_customer(cid, email=final_email)
    reconcile_customer_access(cid)
    return get_customer(cid) or {"customer_id": cid, "email": final_email}


def get_subscription(subscription_id: str) -> Optional[Dict[str, Any]]:
    sid = (subscription_id or "").strip()
    if not sid:
        return None
    if is_embedded_engine():
        with _local.lock:
            rec = _local.subscriptions.get(sid)
            return dict(rec) if rec else None
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("SELECT * FROM subscriptions WHERE subscription_id = %s", (sid,))
            row = cur.fetchone()
            return dict(row) if row else None


def list_subscriptions_for_customer(customer_id: str) -> List[Dict[str, Any]]:
    cid = (customer_id or "").strip()
    if not cid:
        return []
    if is_embedded_engine():
        with _local.lock:
            rows = [dict(s) for s in _local.subscriptions.values() if s.get("customer_id") == cid]
            rows.sort(key=lambda r: str(r.get("updated_at") or ""), reverse=True)
            return rows
    with connection() as con:
        with con.cursor() as cur:
            cur.execute(
                "SELECT * FROM subscriptions WHERE customer_id = %s ORDER BY updated_at DESC",
                (cid,),
            )
            return [dict(r) for r in cur.fetchall()]


def customer_has_pro_access(customer_id: str) -> bool:
    return any(billing.subscription_grants_pro_access(s) for s in list_subscriptions_for_customer(customer_id))


def upsert_subscription(
    subscription_id: str,
    customer_id: str,
    status: str,
    price_id: str,
    product_id: str,
    scheduled_change_action: Optional[str] = None,
    scheduled_change_at: Optional[str] = None,
    event_at: Optional[str] = None,
    user_id: Optional[int] = None,
) -> Dict[str, Any]:
    """Idempotently upsert a Paddle subscription row, tolerating out-of-order customer/subscription events."""
    sid = (subscription_id or "").strip()
    cid = (customer_id or "").strip()
    if not sid or not cid:
        raise ValueError("subscription_id and customer_id are required")

    norm_status = (status or "").strip().lower()
    now_str = _now_iso()

    # Ensure placeholder customer row exists first in case subscription.created arrives before customer.created
    if not get_customer(cid):
        if is_embedded_engine():
            with _local.lock:
                _local.customers.setdefault(
                    cid,
                    {
                        "customer_id": cid,
                        "email": "",
                        "last_event_at": None,
                        "created_at": now_str,
                        "updated_at": now_str,
                    },
                )
        else:
            with connection() as con:
                with con.cursor() as cur:
                    cur.execute(
                        "INSERT IGNORE INTO customers (customer_id, email) VALUES (%s, %s)",
                        (cid, ""),
                    )

    existing = get_subscription(sid)
    if existing:
        prev_evt = existing.get("last_event_at")
        if prev_evt and event_at and event_at < prev_evt:
            return existing
        final_evt = max(filter(None, [prev_evt, event_at]), default=None)
    else:
        final_evt = event_at

    if is_embedded_engine():
        with _local.lock:
            created_str = existing["created_at"] if existing else now_str
            rec = {
                "subscription_id": sid,
                "customer_id": cid,
                "status": norm_status,
                "price_id": (price_id or "").strip(),
                "product_id": (product_id or "").strip(),
                "scheduled_change_action": scheduled_change_action,
                "scheduled_change_at": scheduled_change_at,
                "last_event_at": final_evt,
                "created_at": created_str,
                "updated_at": now_str,
            }
            _local.subscriptions[sid] = rec
            _local.flush_to_disk()
    else:
        with connection() as con:
            with con.cursor() as cur:
                cur.execute(
                    "INSERT INTO subscriptions "
                    "(subscription_id, customer_id, status, price_id, product_id, "
                    "scheduled_change_action, scheduled_change_at, last_event_at) "
                    "VALUES (%s, %s, %s, %s, %s, %s, %s, %s) "
                    "ON DUPLICATE KEY UPDATE "
                    "customer_id = VALUES(customer_id), "
                    "status = VALUES(status), "
                    "price_id = VALUES(price_id), "
                    "product_id = VALUES(product_id), "
                    "scheduled_change_action = VALUES(scheduled_change_action), "
                    "scheduled_change_at = VALUES(scheduled_change_at), "
                    "last_event_at = VALUES(last_event_at)",
                    (
                        sid,
                        cid,
                        norm_status,
                        (price_id or "").strip(),
                        (product_id or "").strip(),
                        scheduled_change_action,
                        scheduled_change_at,
                        final_evt,
                    ),
                )

    if user_id is not None:
        link_user_to_paddle_customer(cid, user_id=user_id)
    reconcile_customer_access(cid)
    return get_subscription(sid) or {"subscription_id": sid, "customer_id": cid, "status": norm_status}


def find_user_by_paddle_customer_id(customer_id: str) -> Optional[Dict[str, Any]]:
    cid = (customer_id or "").strip()
    if not cid:
        return None
    if is_embedded_engine():
        with _local.lock:
            for u in _local.users.values():
                if u.get("paddle_customer_id") == cid:
                    return dict(u)
            return None
    with connection() as con:
        with con.cursor() as cur:
            cur.execute("SELECT * FROM users WHERE paddle_customer_id = %s LIMIT 1", (cid,))
            row = cur.fetchone()
            return dict(row) if row else None


def link_user_to_paddle_customer(
    customer_id: str,
    email: Optional[str] = None,
    user_id: Optional[int] = None,
    transaction_id: Optional[str] = None,
) -> Optional[int]:
    """Bind a Paddle `customer_id` to an internal `users` row safely."""
    cid = (customer_id or "").strip()
    if not cid:
        return None

    matched = find_user_by_paddle_customer_id(cid)
    if not matched and user_id is not None:
        cand = get_user_by_id(int(user_id))
        if cand and (not cand.get("paddle_customer_id") or cand.get("paddle_customer_id") == cid):
            matched = cand

    norm_email = (email or "").strip().lower()
    if not matched and norm_email:
        cand = get_user_by_username(norm_email, require_password=False)
        if cand and (not cand.get("paddle_customer_id") or cand.get("paddle_customer_id") == cid):
            matched = cand

    if not matched and not config.REQUIRE_LOCAL_AUTH:
        all_users = list_users(only_authenticated=False)
        if len(all_users) == 1:
            u1 = get_user_by_id(all_users[0]["id"])
            if u1 and (not u1.get("paddle_customer_id") or u1.get("paddle_customer_id") == cid):
                matched = u1

    if not matched:
        return None

    uid = int(matched["id"])
    if is_embedded_engine():
        with _local.lock:
            u = _local.users.get(uid)
            if u:
                u["paddle_customer_id"] = cid
                if transaction_id:
                    u["paddle_transaction_id"] = transaction_id
                _local.flush_to_disk()
    else:
        with connection() as con:
            with con.cursor() as cur:
                cur.execute(
                    "UPDATE users SET paddle_customer_id = %s, "
                    "paddle_transaction_id = COALESCE(%s, paddle_transaction_id) "
                    "WHERE id = %s",
                    (cid, transaction_id, uid),
                )
    return uid


def reconcile_customer_access(
    customer_id: str,
    transaction_id: Optional[str] = None,
    user_id: Optional[int] = None,
) -> Optional[str]:
    """Recompute and persist a user's `account_tier` from mirrored `subscriptions` rows."""
    cid = (customer_id or "").strip()
    if not cid:
        return None
    cust = get_customer(cid)
    uid = link_user_to_paddle_customer(
        cid,
        email=(cust or {}).get("email"),
        user_id=user_id,
        transaction_id=transaction_id,
    )
    subs = list_subscriptions_for_customer(cid)
    if not subs:
        return None

    active_subs = [s for s in subs if billing.subscription_grants_pro_access(s)]
    has_pro = len(active_subs) > 0
    chosen_sub = active_subs[0]["subscription_id"] if active_subs else subs[0]["subscription_id"]
    new_tier = "pro" if has_pro else "standard"
    if uid is not None:
        set_user_tier(
            uid,
            new_tier,
            paddle_customer_id=cid,
            paddle_subscription_id=chosen_sub,
            paddle_transaction_id=transaction_id,
        )
    return new_tier
