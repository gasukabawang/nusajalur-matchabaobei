"""Disk copy of the partner cache, so the last good partner data survives a container restart.

The in-memory cache in integration_service.py stays the main layer. Every successful partner
response is also written here; after a restart, a key missing from memory is read back from
this file. If a partner is down at that moment, the app still gets the last real data
(marked as cache/stale) instead of an empty list. Nothing is ever invented: only responses
that a partner actually returned are stored.

The file lives next to the main SQLite database (backend/data/, a Docker volume), and any
error here is logged and ignored: the disk copy is a bonus, never a reason for a request to fail.
"""
import json
import logging
import os
import sqlite3
import time
from typing import Any, Optional, Tuple

from app.core.config import settings

logger = logging.getLogger(__name__)

MAX_ROWS = 500  # Bounded so the file stays small on the STB
_PRUNE_EVERY = 50
_writes = 0
_ready_path: Optional[str] = None


def _path() -> str:
    if settings.PARTNER_CACHE_PATH:
        return settings.PARTNER_CACHE_PATH
    url = settings.DATABASE_URL
    if url.startswith("sqlite:///"):
        db_file = url[len("sqlite:///"):]
        return os.path.join(os.path.dirname(db_file) or ".", "partner_cache.db")
    return os.path.join("data", "partner_cache.db")


def _connect() -> sqlite3.Connection:
    global _ready_path
    path = _path()
    conn = sqlite3.connect(path, timeout=2)
    if _ready_path != path:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS partner_cache ("
            " key TEXT PRIMARY KEY, expires_at REAL NOT NULL, saved_at REAL NOT NULL, data TEXT NOT NULL)"
        )
        _ready_path = path
    return conn


def load(key: str) -> Optional[Tuple[float, Any]]:
    """(expires_at, data) for `key`, or None. Expired rows are returned too: they are the stale copy."""
    if not settings.PARTNER_CACHE_PERSIST:
        return None
    try:
        conn = _connect()
        try:
            row = conn.execute("SELECT expires_at, data FROM partner_cache WHERE key = ?", (key,)).fetchone()
        finally:
            conn.close()
        return (row[0], json.loads(row[1])) if row else None
    except Exception as exc:  # noqa: BLE001 - disk copy must never break a request
        logger.warning("partner cache read failed: %s", exc)
        return None


def save(key: str, expires_at: float, data: Any) -> None:
    global _writes
    if not settings.PARTNER_CACHE_PERSIST:
        return
    try:
        payload = json.dumps(data, ensure_ascii=False, default=str)
        conn = _connect()
        try:
            with conn:
                conn.execute(
                    "INSERT OR REPLACE INTO partner_cache (key, expires_at, saved_at, data) VALUES (?, ?, ?, ?)",
                    (key, expires_at, time.time(), payload),
                )
                _writes += 1
                if _writes % _PRUNE_EVERY == 0:
                    conn.execute(
                        "DELETE FROM partner_cache WHERE key NOT IN "
                        "(SELECT key FROM partner_cache ORDER BY saved_at DESC LIMIT ?)",
                        (MAX_ROWS,),
                    )
        finally:
            conn.close()
    except Exception as exc:  # noqa: BLE001
        logger.warning("partner cache write failed: %s", exc)
