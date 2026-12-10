"""Kel 2 · SIGAP (Health & Wellbeing): pharmacies, P3K/medicine stock, and hazard alerts.

Uses the public endpoints under /api/public/* with X-API-Key. SIGAP answers 401 for a wrong key,
403 for a revoked key and 429 when the quota is used up; none of these are retried.
"""
from typing import Optional

from app.config import settings
from app.geo import as_float, haversine_m, point_of
from app.partner_client import Result, cached_call, get_json, list_in

TTL_PHARMACY = 600  # 10 minutes
TTL_STOCK = 600
TTL_HAZARD = 300  # 5 minutes: hazards change quickly
HAZARD_RADIUS_M = 5000
MAX_PHARMACIES = 5


def _headers() -> dict:
    return {"X-API-Key": settings.KEL2_API_KEY} if settings.KEL2_API_KEY else {}


def _base() -> str:
    return settings.KEL2_BASE_URL.rstrip("/")


async def _list_call(key: str, ttl: int, path: str, params: Optional[dict], *list_keys: str) -> Result:
    async def fetch():
        data, err = await get_json("kel2", f"{_base()}{path}", params, _headers())
        if err:
            return None, err
        items = list_in(data, *list_keys)
        return (items, None) if items is not None else (None, "UNEXPECTED_SHAPE")

    return await cached_call(key, ttl, fetch)


async def pharmacies(lat: float, lon: float) -> Result:
    faskes = await _list_call("kel2:faskes:apotek", TTL_PHARMACY, "/api/public/faskes", {"kategori": "Apotek"}, "data", "items", "faskes")
    if faskes.data is None:
        return Result(faskes.status, [], faskes.cached_at, faskes.error)

    stock = await _list_call("kel2:stok", TTL_STOCK, "/api/public/stok-summary", None, "data", "items", "summary")
    stock_map = {}
    for st in stock.data or []:
        k = str(st.get("faskes_id") or st.get("id") or st.get("name") or st.get("nama") or "").lower()
        if k:
            stock_map[k] = st

    out = []
    for f in faskes.data:
        f_lat, f_lon = point_of(f)
        name = str(f.get("name") or f.get("nama") or "Apotek")
        st = stock_map.get(str(f.get("id") or "").lower()) or stock_map.get(name.lower())
        out.append(
            {
                "name": name,
                "address": f.get("address") or f.get("alamat"),
                "distance_m": round(haversine_m(lat, lon, f_lat, f_lon), 1) if f_lat is not None and f_lon is not None else None,
                "lat": f_lat,
                "lon": f_lon,
                "stock": (
                    {
                        "p3k": bool(st.get("p3k", False)),
                        "obat_umum": bool(st.get("obat_umum", False)),
                        "confidence": as_float(st.get("confidence")) or 0.0,
                        "updated_at": st.get("updated_at"),
                    }
                    if st
                    else None
                ),
            }
        )
    out.sort(key=lambda p: p["distance_m"] if p["distance_m"] is not None else 1e9)
    return Result(faskes.status, out[:MAX_PHARMACIES], faskes.cached_at, faskes.error, {"stockStatus": stock.status})


async def hazards(lat: float, lon: float, region: Optional[str] = None) -> Result:
    raw = await _list_call("kel2:hazards", TTL_HAZARD, "/api/public/hazard-alerts", None, "data", "items", "alerts")
    if raw.data is None:
        return Result(raw.status, [], raw.cached_at, raw.error)
    out = []
    for a in raw.data:
        a_region = a.get("district_code") or a.get("region_code")
        a_lat, a_lon = point_of(a)
        near = a_lat is not None and a_lon is not None and haversine_m(lat, lon, a_lat, a_lon) <= HAZARD_RADIUS_M
        same_region = bool(region and a_region and str(region) == str(a_region))
        if near or same_region:
            out.append(
                {
                    "id": str(a["id"]) if a.get("id") is not None else None,
                    "title": str(a.get("title") or a.get("type") or "Peringatan Bahaya"),
                    "severity": str(a.get("severity") or "medium"),
                    "description": a.get("description") or a.get("message"),
                    "district_code": a_region,
                    "lat": a_lat,
                    "lon": a_lon,
                }
            )
    return Result(raw.status, out, raw.cached_at, raw.error)
