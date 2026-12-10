"""HTTP access to partner APIs: timeout, one retry, last-good cache, and a call log.

Every adapter goes through `cached_call`, so all partners behave the same way when they fail:
  live    fetched just now
  cache   served from a fresh cached copy (within its TTL), partner not called
  stale   partner failed, the last successful copy is served (with its cachedAt)
  offline partner failed and nothing was ever cached: empty result, never invented data
"""
import asyncio
import json
import logging
import os
import sqlite3
import time
from collections import OrderedDict, deque
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable, Dict, Optional, Tuple
from urllib.parse import urlsplit

import httpx

from app.config import settings

logger = logging.getLogger(__name__)

USER_AGENT = "NusaJalur-Integration/1.0 (+https://matchabaobei.stei.fun)"

CALL_LOG: deque = deque(maxlen=settings.LOG_MAX_ENTRIES)
_CACHE: "OrderedDict[str, Tuple[float, Any]]" = OrderedDict()
_client: Optional[httpx.AsyncClient] = None


def now_iso(ts: Optional[float] = None) -> str:
    return datetime.fromtimestamp(ts if ts is not None else time.time(), tz=timezone.utc).isoformat(timespec="seconds")


def get_client() -> httpx.AsyncClient:
    global _client
    if _client is None:
        _client = httpx.AsyncClient(
            timeout=settings.PARTNER_TIMEOUT_SECONDS,
            headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
        )
    return _client


async def close_client() -> None:
    global _client
    if _client is not None:
        await _client.aclose()
        _client = None


def _log(partner: str, url: str, params: Optional[dict], status: int, latency_ms: int, attempt: int, outcome: str) -> None:
    # Only host + path + query are logged; headers (API keys) never are.
    parts = urlsplit(url)
    CALL_LOG.append(
        {
            "at": now_iso(),
            "partner": partner,
            "request": f"GET {parts.netloc}{parts.path}",
            "params": params or {},
            "status": status,
            "latency_ms": latency_ms,
            "attempt": attempt,
            "outcome": outcome,
        }
    )


async def get_json(partner: str, url: str, params: Optional[dict] = None, headers: Optional[dict] = None) -> Tuple[Any, Optional[str]]:
    """GET a partner endpoint. Returns (json, None) on success or (None, error_code).

    Network errors, timeouts and 5xx are retried once; 4xx (bad key, revoked, quota) are not,
    because repeating them cannot succeed and only spends the partner's quota.
    """
    client = get_client()
    for attempt in (1, 2):
        start = time.monotonic()
        try:
            resp = await client.get(url, params=params, headers=headers or {})
            latency = int((time.monotonic() - start) * 1000)
            if resp.status_code == 200:
                try:
                    data = resp.json()
                except ValueError:
                    _log(partner, url, params, 200, latency, attempt, "bad_json")
                    return None, "BAD_JSON"
                _log(partner, url, params, 200, latency, attempt, "ok")
                return data, None
            error = f"HTTP_{resp.status_code}"
            retriable = resp.status_code >= 500
            _log(partner, url, params, resp.status_code, latency, attempt, "retry" if retriable and attempt == 1 else "error")
            if not retriable:
                return None, error
        except httpx.TimeoutException:
            latency = int((time.monotonic() - start) * 1000)
            error = "TIMEOUT"
            _log(partner, url, params, 0, latency, attempt, "retry" if attempt == 1 else "timeout")
        except httpx.HTTPError:
            latency = int((time.monotonic() - start) * 1000)
            error = "NETWORK"
            _log(partner, url, params, 0, latency, attempt, "retry" if attempt == 1 else "network_error")
        if attempt == 1:
            await asyncio.sleep(settings.RETRY_DELAY_SECONDS)
    return None, error


@dataclass
class Result:
    status: str  # live | cache | stale | offline | skipped
    data: Any = None
    cached_at: Optional[str] = None
    error: Optional[str] = None
    extra: Dict[str, Any] = field(default_factory=dict)

    def envelope(self, empty: Any = None) -> Dict[str, Any]:
        body = {
            "status": self.status,
            "cachedAt": self.cached_at,
            "error": self.error,
            "items" if isinstance(empty, list) else "data": self.data if self.data is not None else empty,
        }
        body.update(self.extra)
        return body


# ---- Disk copy of the cache ------------------------------------------------------------
# Every successful partner response is also written to SQLite (CACHE_PATH, a Docker volume), so
# the last real data survives a container restart. Read back only when a key is not in memory.
# Errors are logged and ignored: the disk copy never makes a request fail.
_DB_READY: Optional[str] = None  # path whose table has been created


def _db() -> sqlite3.Connection:
    global _DB_READY
    folder = os.path.dirname(settings.CACHE_PATH)
    if folder:
        os.makedirs(folder, exist_ok=True)
    conn = sqlite3.connect(settings.CACHE_PATH, timeout=2)
    if _DB_READY != settings.CACHE_PATH:
        conn.execute("CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, saved_at REAL NOT NULL, data TEXT NOT NULL)")
        _DB_READY = settings.CACHE_PATH
    return conn


def _disk_load(key: str) -> Optional[Tuple[float, Any]]:
    if not settings.CACHE_PATH:
        return None
    try:
        conn = _db()
        try:
            row = conn.execute("SELECT saved_at, data FROM cache WHERE key = ?", (key,)).fetchone()
        finally:
            conn.close()
        return (row[0], json.loads(row[1])) if row else None
    except Exception as exc:  # noqa: BLE001
        logger.warning("cache read failed: %s", exc)
        return None


def _disk_save(key: str, ts: float, data: Any) -> None:
    if not settings.CACHE_PATH:
        return
    try:
        conn = _db()
        try:
            with conn:
                conn.execute(
                    "INSERT OR REPLACE INTO cache (key, saved_at, data) VALUES (?, ?, ?)",
                    (key, ts, json.dumps(data, ensure_ascii=False, default=str)),
                )
                conn.execute(
                    "DELETE FROM cache WHERE key NOT IN (SELECT key FROM cache ORDER BY saved_at DESC LIMIT ?)",
                    (settings.CACHE_DISK_MAX_ENTRIES,),
                )
        finally:
            conn.close()
    except Exception as exc:  # noqa: BLE001
        logger.warning("cache write failed: %s", exc)


def _remember(key: str, ts: float, data: Any) -> None:
    _CACHE[key] = (ts, data)
    _CACHE.move_to_end(key)
    while len(_CACHE) > settings.CACHE_MAX_ENTRIES:
        _CACHE.popitem(last=False)


def _cache_put(key: str, data: Any) -> float:
    ts = time.time()
    _remember(key, ts, data)
    _disk_save(key, ts, data)
    return ts


def _cache_get(key: str) -> Optional[Tuple[float, Any]]:
    hit = _CACHE.get(key)
    if hit is None:
        hit = _disk_load(key)
        if hit is not None:
            _remember(key, *hit)
    return hit


def cache_clear(disk: bool = False) -> None:
    """Empty the memory cache (like a restart); with disk=True also the disk copy."""
    _CACHE.clear()
    if disk and settings.CACHE_PATH:
        try:
            conn = _db()
            with conn:
                conn.execute("DELETE FROM cache")
            conn.close()
        except Exception as exc:  # noqa: BLE001
            logger.warning("cache clear failed: %s", exc)


async def cached_call(key: str, ttl_seconds: int, fetch: Callable[[], Awaitable[Tuple[Any, Optional[str]]]]) -> Result:
    """Serve `key` from cache while fresh; otherwise fetch, falling back to the last good copy."""
    hit = _cache_get(key)
    if hit and time.time() - hit[0] < ttl_seconds:
        return Result("cache", hit[1], now_iso(hit[0]))
    data, error = await fetch()
    if error is None:
        ts = _cache_put(key, data)
        return Result("live", data, now_iso(ts))
    if hit:
        return Result("stale", hit[1], now_iso(hit[0]), error)
    return Result("offline", None, None, error)


def list_in(data: Any, *keys: str) -> Optional[list]:
    """The list inside a partner response, whether it is the body itself or under one of `keys`."""
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        for k in keys:
            if isinstance(data.get(k), list):
                return data[k]
    return None


def last_outcome_by_partner() -> Dict[str, Dict[str, Any]]:
    out: Dict[str, Dict[str, Any]] = {}
    for entry in CALL_LOG:
        out[entry["partner"]] = {"at": entry["at"], "status": entry["status"], "outcome": entry["outcome"]}
    return out
