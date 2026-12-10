"""Kel 3 · Kisah & Kalender Budaya (KKB): cultural events and stories near a trail.

Public read endpoints (no key needed): /api/events and /api/stories/nearby, both with
lat, lon and radius_km=2 as agreed. `expected_attendance` drives NusaJalur's event pricing.
"""
from typing import Optional

from app.config import settings
from app.geo import point_of
from app.partner_client import Result, cached_call, get_json, list_in

TTL_EVENTS = 3600  # 1 hour
TTL_STORIES = 86400  # 24 hours
RADIUS_KM = 2
MAX_ITEMS = 5


def _headers() -> dict:
    return {"X-API-Key": settings.KEL3_API_KEY} if settings.KEL3_API_KEY else {}


def _base() -> str:
    return settings.KEL3_BASE_URL.rstrip("/")


def _event(e: dict) -> dict:
    lat, lon = point_of(e)
    loc = e.get("location")
    attendance = e.get("expected_attendance")
    return {
        "id": str(e.get("id") or e.get("event_id") or ""),
        "name": str(e.get("name") or e.get("title") or "Acara Budaya"),
        "start_date": e.get("start_date") or e.get("date"),
        "end_date": e.get("end_date"),
        "setting": e.get("setting"),
        "expected_attendance": int(attendance) if isinstance(attendance, (int, float)) else None,
        "location_name": e.get("location_name") or e.get("location_text") or (loc if isinstance(loc, str) else None),
        "description": e.get("description"),
        "lat": lat,
        "lon": lon,
        "source_url": e.get("source_url"),
    }


def _story(s: dict) -> dict:
    lat, lon = point_of(s)
    return {
        "id": str(s.get("id") or s.get("story_id") or ""),
        "title": str(s.get("title") or "Kisah Budaya"),
        "type": s.get("type") or s.get("category"),
        "summary": s.get("summary") or s.get("excerpt"),
        "content": s.get("content") or s.get("body"),
        "author": s.get("author_display"),
        "lat": lat,
        "lon": lon,
    }


async def events(lat: float, lon: float, date_from: Optional[str] = None, date_to: Optional[str] = None) -> Result:
    params = {"lat": round(lat, 4), "lon": round(lon, 4), "radius_km": RADIUS_KM}
    if date_from:
        params["from"] = date_from
    if date_to:
        params["to"] = date_to

    async def fetch():
        data, err = await get_json("kel3", f"{_base()}/api/events", params, _headers())
        if err:
            return None, err
        items = list_in(data, "items", "events", "data")
        return ([_event(e) for e in items], None) if items is not None else (None, "UNEXPECTED_SHAPE")

    key = f"kel3:events:{round(lat, 3)}:{round(lon, 3)}:{date_from}:{date_to}"
    res = await cached_call(key, TTL_EVENTS, fetch)
    return Result(res.status, (res.data or [])[:MAX_ITEMS] if date_from is None else (res.data or []), res.cached_at, res.error)


async def stories(lat: float, lon: float) -> Result:
    async def fetch():
        data, err = await get_json(
            "kel3", f"{_base()}/api/stories/nearby", {"lat": round(lat, 4), "lon": round(lon, 4), "radius_km": RADIUS_KM}, _headers()
        )
        if err:
            return None, err
        items = list_in(data, "items", "stories", "data")
        return ([_story(s) for s in items], None) if items is not None else (None, "UNEXPECTED_SHAPE")

    res = await cached_call(f"kel3:stories:{round(lat, 3)}:{round(lon, 3)}", TTL_STORIES, fetch)
    return Result(res.status, (res.data or [])[:MAX_ITEMS], res.cached_at, res.error)
