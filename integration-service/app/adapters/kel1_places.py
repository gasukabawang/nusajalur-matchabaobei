"""Kel 1 · Bolang API (Katalog Tempat): places around a trail.

A place is listed when it is within 2.5 km of any stop but not one of the stops itself (<150 m),
ordered by distance from the last stop. When rain is likely on the visit date (>= 70%),
indoor places are moved to the top so visitors have somewhere dry to go next.
"""
import asyncio
from datetime import datetime
from typing import List, Optional, Tuple

from app.adapters.weather import rain_risk
from app.config import settings
from app.geo import as_float, haversine_m, today_wib
from app.partner_client import Result, cached_call, get_json, list_in

TTL = 21600  # 6 hours: the catalogue rarely changes
RADIUS_M = 2500
SAME_AS_STOP_M = 150
MAX_ITEMS = 6
DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]


async def _catalogue() -> Result:
    async def fetch():
        headers = {"X-API-Key": settings.KEL1_API_KEY} if settings.KEL1_API_KEY else {}
        data, err = await get_json("kel1", f"{settings.KEL1_BASE_URL.rstrip('/')}/api/places", {"limit": 100}, headers)
        if err:
            return None, err
        items = list_in(data, "data", "items", "places")
        return (items, None) if items is not None else (None, "UNEXPECTED_SHAPE")

    return await cached_call("kel1:places", TTL, fetch)


def _normalize(p: dict, stops: List[Tuple[float, float]], day_key: str) -> Optional[dict]:
    lat, lon = as_float(p.get("lat")), as_float(p.get("lon", p.get("lng")))
    if lat is None or lon is None:
        return None
    nearest = min(haversine_m(s[0], s[1], lat, lon) for s in stops)
    if nearest < SAME_AS_STOP_M or nearest > RADIUS_M:
        return None
    hours_map = p.get("opening_hours") or {}
    hours = hours_map.get(day_key) if isinstance(hours_map, dict) else None
    photo = p.get("photo") if isinstance(p.get("photo"), dict) else {}
    last = stops[-1]
    return {
        "id": str(p.get("id")),
        "name": p.get("name") or "",
        "category": p.get("category"),
        "lat": lat,
        "lon": lon,
        "distance_m": round(haversine_m(last[0], last[1], lat, lon)),
        "outdoor": bool(p.get("outdoor")),
        "opens": hours[0] if hours else None,
        "closes": hours[1] if hours else None,
        "closed_today": bool(hours_map) and not hours,
        "visit_min": p.get("default_visit_min"),
        "photo_url": photo.get("url"),
        "photo_credit": photo.get("credit"),
    }


async def nearby_places(stops: List[Tuple[float, float]], visit_date: Optional[str]) -> Result:
    try:
        day = datetime.strptime(visit_date, "%Y-%m-%d").date() if visit_date else today_wib()
    except ValueError:
        day = today_wib()
    day_key = DAY_KEYS[day.weekday()]

    # Kel 1 and the forecast are independent: fetch both at once so a slow partner costs one
    # timeout, not two in a row (the core on the STB waits at most INTEGRATION_TIMEOUT_SECONDS).
    catalogue, weather = await asyncio.gather(_catalogue(), rain_risk(stops[0][0], stops[0][1], day.isoformat()))
    if catalogue.data is None:
        return Result(catalogue.status, [], catalogue.cached_at, catalogue.error, {"rainPriority": False})

    items = [n for n in (_normalize(p, stops, day_key) for p in catalogue.data) if n]
    items.sort(key=lambda i: i["distance_m"])

    rainy = bool(weather.data) and weather.data["probability"] >= 70
    if rainy:
        items.sort(key=lambda i: (i["outdoor"], i["distance_m"]))  # indoor (False) first

    return Result(catalogue.status, items[:MAX_ITEMS], catalogue.cached_at, catalogue.error, {"rainPriority": rainy})
