"""Tests for local-only MySQL schema, loopback host enforcement, pool reuse, and local disk persistence."""

import os
import tempfile
from unittest.mock import MagicMock, patch

import pytest

from moebius import config, db


def test_mysql_schema_statements_are_valid_innodb_utf8mb4():
    with open(config.SCHEMA_PATH, "r", encoding="utf-8") as f:
        sql = f.read()
    stmts = db.parse_schema_statements(sql)
    assert len(stmts) == 10
    expected_tables = [
        "users",
        "plans",
        "events",
        "todos",
        "local_notifications",
        "sent_notifications",
        "muted_titles",
        "login_attempts",
        "customers",
        "subscriptions",
    ]
    for tbl in expected_tables:
        assert any(f"CREATE TABLE IF NOT EXISTS {tbl}" in s for s in stmts)
    for s in stmts:
        assert "ENGINE=InnoDB" in s
        assert "utf8mb4" in s


def test_rejects_non_local_database_hosts():
    assert config.assert_local_host("127.0.0.1") == "127.0.0.1"
    assert config.assert_local_host("localhost") == "localhost"
    assert config.assert_local_host("::1") == "::1"

    with pytest.raises(RuntimeError, match="strictly local-only"):
        config.assert_local_host("db.remote-cloud.example.com", "MOEBIUS_DB_HOST")
    with pytest.raises(RuntimeError, match="strictly local-only"):
        config.assert_local_host("0.0.0.0", "--host")
    with pytest.raises(RuntimeError, match="strictly local-only"):
        config.assert_local_host("192.168.1.50", "MOEBIUS_DB_HOST")

    # Cloud deployment mode permits cloud MySQL and 0.0.0.0 bind host
    with patch.dict(os.environ, {"MOEBIUS_DEPLOYMENT_MODE": "cloud"}):
        assert config.assert_local_host("db.remote-cloud.example.com", "MOEBIUS_DB_HOST") == "db.remote-cloud.example.com"
        assert config.assert_local_host("0.0.0.0", "--host") == "0.0.0.0"


def test_local_disk_file_engine_persists_across_reloads():
    with tempfile.TemporaryDirectory() as tmp:
        file_path = os.path.join(tmp, "local_store.json")
        prev_engine, prev_path = config.DB_ENGINE, config.LOCAL_FILE_DB_PATH
        config.DB_ENGINE = "file"
        config.LOCAL_FILE_DB_PATH = file_path
        try:
            db.reset_memory_db()
            tid = db.create_todo(1, "Stored locally on disk", "2026-12-12")
            assert os.path.isfile(file_path)

            # Simulate fresh restart reading back from disk
            db._local.reset()
            db.init_db()
            todos = db.list_todos(1)
            assert any(t["id"] == tid and t["text"] == "Stored locally on disk" for t in todos)
        finally:
            config.DB_ENGINE = prev_engine
            config.LOCAL_FILE_DB_PATH = prev_path


def test_mysql_request_scoped_connection_reuse():
    """Verify multiple repository calls inside one `request_session()` share 1 local MySQL connection."""
    mock_conn = MagicMock()
    mock_cursor = MagicMock()
    mock_cursor.fetchall.return_value = []
    mock_cursor.fetchone.return_value = {"settings": "{}"}
    mock_conn.cursor.return_value.__enter__.return_value = mock_cursor

    prev_engine = config.DB_ENGINE
    config.DB_ENGINE = "mysql"
    try:
        with patch.object(db._pool, "acquire", return_value=mock_conn) as acq, patch.object(
            db._pool, "release"
        ) as rel:
            with db.request_session():
                db.get_settings(1)
                db.list_events(1, "2026-12-01", "2026-12-14")
                db.list_todos(1)
                db.list_plans(1)
            assert acq.call_count == 1
            assert mock_conn.commit.call_count == 1
            assert rel.call_count == 1
    finally:
        config.DB_ENGINE = prev_engine
