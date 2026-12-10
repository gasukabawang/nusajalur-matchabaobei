import math
from datetime import date, datetime, timedelta, timezone

WIB = timezone(timedelta(hours=7))


def today_wib() -> date:
    """Today in Bandung, independent of the container's time zone."""
    return datetime.now(WIB).date()


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance in metres."""
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def as_float(value):
    try:
        return float(value) if value is not None else None
    except (TypeError, ValueError):
        return None


def point_of(item: dict):
    """(lat, lon) from either flat lat/lon(/lng) or a nested `location` object."""
    loc = item.get("location") if isinstance(item.get("location"), dict) else item
    lat = as_float(loc.get("lat", loc.get("latitude")))
    lon = as_float(loc.get("lon", loc.get("lng", loc.get("longitude"))))
    return lat, lon
