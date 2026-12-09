"""Photo relay for Wikimedia Commons.

Every photo in the app (trail heroes, Kel 1 places, Kel 3 stories) is hosted on
upload.wikimedia.org, which refuses requests whose User-Agent is Android's default
"okhttp". Expo Go on Android sends exactly that for <Image>, so the mobile app loads
those photos through here instead: the server fetches them with a proper User-Agent.

Only Wikimedia Commons paths are accepted, so this cannot be used as an open proxy.
Responses are marked cacheable for a month; the path ends in the file's own extension
(.jpg/.png), so Cloudflare caches them at the edge and the STB rarely serves one twice.
"""
import logging
import re
import threading
from collections import OrderedDict
from typing import Tuple

import httpx
from fastapi import APIRouter, Response

from app.core.exceptions import AppException, NotFoundException

logger = logging.getLogger("nusajalur.media")

router = APIRouter(prefix="/media", tags=["Media (Photo Relay)"])

UPSTREAM = "https://upload.wikimedia.org/"
USER_AGENT = "NusaJalur/1.0 (student project; https://matchabaobei.stei.fun)"
# wikipedia/commons/[thumb/]a/ab/File.jpg[/960px-File.jpg]
_ALLOWED = re.compile(r"^wikipedia/commons/(thumb/)?[0-9a-f]/[0-9a-f]{2}/[^/]+(/[^/]+)?$")
_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_BYTES = 3 * 1024 * 1024
CACHE_HEADER = "public, max-age=2592000, immutable"  # 30 days

# Small in-memory cache: the STB container has 256 MB, so it holds at most ~12 MB of photos.
_CACHE: "OrderedDict[str, Tuple[bytes, str]]" = OrderedDict()
_CACHE_MAX_BYTES = 12 * 1024 * 1024
_cache_bytes = 0
_lock = threading.Lock()


def _cache_get(path: str):
    with _lock:
        hit = _CACHE.get(path)
        if hit:
            _CACHE.move_to_end(path)
        return hit


def _cache_put(path: str, body: bytes, content_type: str) -> None:
    global _cache_bytes
    with _lock:
        if path in _CACHE:
            return
        _CACHE[path] = (body, content_type)
        _cache_bytes += len(body)
        while _cache_bytes > _CACHE_MAX_BYTES and _CACHE:
            _, (old, _t) = _CACHE.popitem(last=False)
            _cache_bytes -= len(old)


@router.get(
    "/wikimedia/{path:path}",
    summary="Relay a Wikimedia Commons photo",
    responses={200: {"content": {"image/jpeg": {}}}},
)
def wikimedia_photo(path: str):
    if not _ALLOWED.match(path):
        raise NotFoundException(code="MEDIA_NOT_FOUND", message="Gambar tidak ditemukan.")

    cached = _cache_get(path)
    if cached:
        body, content_type = cached
        return Response(content=body, media_type=content_type, headers={"Cache-Control": CACHE_HEADER})

    try:
        with httpx.Client(timeout=10.0, follow_redirects=True) as client:
            resp = client.get(UPSTREAM + path, headers={"User-Agent": USER_AGENT})
    except httpx.HTTPError as exc:
        logger.warning("Wikimedia fetch failed for %s: %s", path, exc)
        raise AppException(status_code=502, code="MEDIA_UPSTREAM_ERROR", message="Gambar sedang tidak dapat diambil.")

    content_type = resp.headers.get("content-type", "").split(";")[0].strip()
    if resp.status_code == 404:
        raise NotFoundException(code="MEDIA_NOT_FOUND", message="Gambar tidak ditemukan.")
    if resp.status_code != 200 or content_type not in _TYPES or len(resp.content) > MAX_BYTES:
        logger.warning("Wikimedia refused %s: status=%s type=%s", path, resp.status_code, content_type)
        raise AppException(status_code=502, code="MEDIA_UPSTREAM_ERROR", message="Gambar sedang tidak dapat diambil.")

    _cache_put(path, resp.content, content_type)
    return Response(content=resp.content, media_type=content_type, headers={"Cache-Control": CACHE_HEADER})
