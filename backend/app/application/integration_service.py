import logging
import math
import time
from datetime import date, datetime
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.application import partner_cache_store
from app.core.config import settings
from app.domain.models import Trail
from app.domain.schemas.integration import (
    CulturalContextResponse,
    CulturalEventItem,
    CulturalStoryItem,
    HazardAlertItem,
    HealthSupportResponse,
    NearbyPlaceItem,
    NearbyPlacesResponse,
    PharmacyStockInfo,
    PharmacySupportItem,
)
from app.domain.schemas.pricing import EventDemandInfo, RainRiskInfo

logger = logging.getLogger("nusajalur.integrations")

# Lightweight in-memory TTL cache (bounded to protect 256MB container)
# Format: key -> (expires_at_epoch, data)
_CACHE: Dict[str, Tuple[float, Any]] = {}
_MAX_CACHE_ENTRIES = 200

TTL_WEATHER = 1800  # 30 minutes
TTL_EVENTS = 3600  # 1 hour
TTL_STORIES = 86400  # 24 hours
TTL_PHARMACY = 600  # 10 minutes
TTL_HAZARD = 300  # 5 minutes
TTL_PLACES = 21600  # 6 hours (Kel 1 catalogue changes rarely)

PLACE_RADIUS_M = 2500  # how far from the route a place may be
PLACE_SAME_AS_STOP_M = 150  # closer than this = it is one of our own stops
_DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]


def _haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _cache_get(key: str) -> Tuple[Optional[Any], bool, bool]:
    """Returns (data, hit, is_stale).

    Memory first; after a restart the last good copy is read back from disk (partner_cache_store).
    """
    entry = _CACHE.get(key)
    if not entry:
        entry = partner_cache_store.load(key)
        if not entry:
            return None, False, False
        _remember(key, entry)
    expires_at, data = entry
    is_stale = time.time() > expires_at
    return data, True, is_stale


def _remember(key: str, entry: Tuple[float, Any]) -> None:
    if key not in _CACHE and len(_CACHE) >= _MAX_CACHE_ENTRIES:
        # Evict oldest entry (it stays on disk)
        oldest_key = next(iter(_CACHE))
        _CACHE.pop(oldest_key, None)
    _CACHE[key] = entry


def _cache_set(key: str, data: Any, ttl_seconds: int) -> None:
    expires_at = time.time() + ttl_seconds
    _remember(key, (expires_at, data))
    partner_cache_store.save(key, expires_at, data)


def _fetch_json(
    url: str,
    params: Optional[Dict[str, Any]] = None,
    headers: Optional[Dict[str, str]] = None,
) -> Tuple[Optional[Any], int]:
    """Synchronous HTTP GET with strict timeout. Returns (json_data, status_code)."""
    start = time.time()
    try:
        with httpx.Client(timeout=settings.PARTNER_TIMEOUT_SECONDS) as client:
            resp = client.get(url, params=params, headers=headers)
            latency_ms = int((time.time() - start) * 1000)
            logger.info("Partner GET %s status=%s latency=%dms", url, resp.status_code, latency_ms)
            if resp.status_code == 200:
                return resp.json(), resp.status_code
            return None, resp.status_code
    except Exception as exc:
        latency_ms = int((time.time() - start) * 1000)
        logger.warning("Partner GET %s failed (%s) latency=%dms", url, exc, latency_ms)
        return None, 0


class IntegrationService:
    """Anti-Corruption Layer (ACL) for Kel 1, Kel 2, and Kel 3."""

    @staticmethod
    def _trail_coords(trail: Trail) -> Tuple[float, float]:
        if trail.waypoints:
            return trail.waypoints[0].lat, trail.waypoints[0].lon
        # Fallback Bandung center
        return -6.9175, 107.6191

    @staticmethod
    def _is_bandung(trail: Trail) -> bool:
        return "bandung" in (trail.city or "").lower()

    def get_weather_risk(
        self, lat: float, lon: float, visit_date: Optional[str] = None
    ) -> RainRiskInfo:
        target_date_str = visit_date or date.today().isoformat()
        try:
            target_d = datetime.strptime(target_date_str, "%Y-%m-%d").date()
            delta_days = (target_d - date.today()).days
            if delta_days < 0 or delta_days > 15:
                return RainRiskInfo(probability=0, level="unknown", source="fallback")
        except ValueError:
            return RainRiskInfo(probability=0, level="unknown", source="fallback")

        cache_key = f"weather:{round(lat, 3)}:{round(lon, 3)}:{target_date_str}"
        cached, hit, is_stale = _cache_get(cache_key)
        if hit and not is_stale:
            return RainRiskInfo(**cached, source="cache")

        # Public forecast straight from Open-Meteo (no partner needed for weather).
        data, status = _fetch_json(
            settings.WEATHER_BASE_URL,
            params={
                "latitude": lat,
                "longitude": lon,
                "daily": "precipitation_probability_max",
                "timezone": "Asia/Jakarta",
                "start_date": target_date_str,
                "end_date": target_date_str,
            },
        )

        values = (data or {}).get("daily", {}).get("precipitation_probability_max") if isinstance(data, dict) else None
        if values and values[0] is not None:
            prob = int(values[0])
            level = "high" if prob >= 70 else ("medium" if prob >= 40 else "low")
            payload = {"probability": prob, "level": level}
            _cache_set(cache_key, payload, TTL_WEATHER)
            return RainRiskInfo(**payload, source="live")

        if hit and cached:
            return RainRiskInfo(**cached, source="cache")
        return RainRiskInfo(probability=0, level="unknown", source="fallback")

    def get_event_demand(
        self, trail: Trail, visit_date: Optional[str] = None
    ) -> EventDemandInfo:
        if not self._is_bandung(trail):
            return EventDemandInfo(source="skipped")

        lat, lon = self._trail_coords(trail)
        target_date_str = visit_date or date.today().isoformat()
        cache_key = f"events:{trail.id}:{target_date_str}"
        cached, hit, is_stale = _cache_get(cache_key)

        events_list: Optional[List[Dict[str, Any]]] = None
        source = "fallback"

        if hit and not is_stale:
            events_list = cached
            source = "cache"
        else:
            headers = {}
            if settings.KEL3_API_KEY:
                headers["X-API-Key"] = settings.KEL3_API_KEY
            data, _ = _fetch_json(
                f"{settings.KEL3_BASE_URL.rstrip('/')}/api/events",
                params={
                    "lat": lat,
                    "lon": lon,
                    "radius_km": 3,
                    "from": target_date_str,
                    "to": target_date_str,
                },
                headers=headers,
            )
            if data is not None:
                events_list = data if isinstance(data, list) else data.get("items", data.get("events", data.get("data", [])))
                if isinstance(events_list, list):
                    _cache_set(cache_key, events_list, TTL_EVENTS)
                    source = "live"
            elif hit and cached is not None:
                events_list = cached
                source = "cache"

        if not events_list:
            return EventDemandInfo(source=source)

        # Pick highest attendance event
        top_event = max(
            events_list,
            key=lambda e: int(e.get("expected_attendance") or 0),
        )
        attendance = int(top_event.get("expected_attendance") or 0)
        if attendance > 2000:
            multiplier = 1.2
        elif attendance >= 500:
            multiplier = 1.1
        else:
            multiplier = 1.0

        return EventDemandInfo(
            event_id=str(top_event.get("id") or top_event.get("event_id") or ""),
            event_name=top_event.get("name") or top_event.get("title"),
            expected_attendance=attendance,
            multiplier=multiplier,
            source=source,
        )

    def get_cultural_context(self, trail: Trail) -> CulturalContextResponse:
        if not self._is_bandung(trail):
            return CulturalContextResponse(
                trail_id=trail.id,
                district_code=trail.district_code,
                events=[],
                stories=[],
                source="skipped",
                stale=False,
            )

        lat, lon = self._trail_coords(trail)
        headers = {}
        if settings.KEL3_API_KEY:
            headers["X-API-Key"] = settings.KEL3_API_KEY

        # 1. Events
        events_key = f"ctx_events:{trail.id}"
        ev_cached, ev_hit, ev_stale = _cache_get(events_key)
        events_raw: List[Dict[str, Any]] = []
        ev_source = "fallback"
        ev_is_stale = False

        if ev_hit and not ev_stale:
            events_raw = ev_cached
            ev_source = "cache"
        else:
            data, _ = _fetch_json(
                f"{settings.KEL3_BASE_URL.rstrip('/')}/api/events",
                params={"lat": lat, "lon": lon, "radius_km": 3},
                headers=headers,
            )
            if data is not None:
                parsed = data if isinstance(data, list) else data.get("items", data.get("events", data.get("data", [])))
                if isinstance(parsed, list):
                    events_raw = parsed
                    _cache_set(events_key, events_raw, TTL_EVENTS)
                    ev_source = "live"
            elif ev_hit and ev_cached is not None:
                events_raw = ev_cached
                ev_source = "cache"
                ev_is_stale = True

        # 2. Stories nearby (always count_read=false when fetching detail)
        stories_key = f"ctx_stories:{trail.id}"
        st_cached, st_hit, st_stale = _cache_get(stories_key)
        stories_raw: List[Dict[str, Any]] = []
        st_source = "fallback"
        st_is_stale = False

        if st_hit and not st_stale:
            stories_raw = st_cached
            st_source = "cache"
        else:
            data, _ = _fetch_json(
                f"{settings.KEL3_BASE_URL.rstrip('/')}/api/stories/nearby",
                params={"lat": lat, "lon": lon, "radius_km": 2},
                headers=headers,
            )
            if data is not None:
                parsed = data if isinstance(data, list) else data.get("items", data.get("stories", data.get("data", [])))
                if isinstance(parsed, list):
                    stories_raw = parsed
                    _cache_set(stories_key, stories_raw, TTL_STORIES if parsed else TTL_HAZARD)
                    st_source = "live"
            elif st_hit and st_cached is not None:
                stories_raw = st_cached
                st_source = "cache"
                st_is_stale = True

        events = [
            CulturalEventItem(
                id=str(e.get("id") or e.get("event_id") or ""),
                name=str(e.get("name") or e.get("title") or "Acara Budaya"),
                start_date=e.get("start_date") or e.get("date"),
                setting=e.get("setting"),
                expected_attendance=e.get("expected_attendance"),
                location_name=e.get("location_name")
                or e.get("location_text")
                or (e.get("location") if isinstance(e.get("location"), str) else None),
                end_date=e.get("end_date"),
                description=e.get("description"),
                lat=(e.get("location") or {}).get("lat") if isinstance(e.get("location"), dict) else e.get("lat"),
                lon=(e.get("location") or {}).get("lon") if isinstance(e.get("location"), dict) else e.get("lon"),
                source_url=e.get("source_url"),
            )
            for e in events_raw[:5]
        ]

        stories = [
            CulturalStoryItem(
                id=str(s.get("id") or s.get("story_id") or ""),
                title=str(s.get("title") or "Kisah Budaya"),
                type=s.get("type") or s.get("category"),
                summary=s.get("summary") or s.get("excerpt"),
                content=s.get("content") or s.get("body"),
                author=s.get("author_display"),
                lat=(s.get("location") or {}).get("lat") if isinstance(s.get("location"), dict) else s.get("lat"),
                lon=(s.get("location") or {}).get("lon") if isinstance(s.get("location"), dict) else s.get("lon"),
            )
            for s in stories_raw[:5]
        ]

        overall_source = "live" if (ev_source == "live" or st_source == "live") else (
            "cache" if (ev_source == "cache" or st_source == "cache") else "fallback"
        )
        return CulturalContextResponse(
            trail_id=trail.id,
            district_code=trail.district_code,
            events=events,
            stories=stories,
            source=overall_source,
            stale=ev_is_stale or st_is_stale,
        )

    def get_hazard_alerts(self, trail: Trail) -> Tuple[List[HazardAlertItem], str, bool]:
        cache_key = "kel2:hazard_alerts"
        cached, hit, is_stale = _cache_get(cache_key)
        raw_alerts: List[Dict[str, Any]] = []
        source = "fallback"
        stale = False

        if hit and not is_stale:
            raw_alerts = cached
            source = "cache"
        else:
            headers = {}
            if settings.KEL2_API_KEY:
                headers["X-API-Key"] = settings.KEL2_API_KEY
            data, _ = _fetch_json(
                f"{settings.KEL2_BASE_URL.rstrip('/')}/api/public/hazard-alerts",
                headers=headers,
            )
            if data is not None:
                parsed = data if isinstance(data, list) else data.get("alerts", data.get("data", []))
                if isinstance(parsed, list):
                    raw_alerts = parsed
                    _cache_set(cache_key, raw_alerts, TTL_HAZARD)
                    source = "live"
            elif hit and cached is not None:
                raw_alerts = cached
                source = "cache"
                stale = True

        # Filter alerts relevant to trail district_code or nearby coordinates
        lat, lon = self._trail_coords(trail)
        filtered: List[HazardAlertItem] = []
        for a in raw_alerts:
            a_district = a.get("district_code") or a.get("region_code")
            a_lat = a.get("lat")
            a_lon = a.get("lon") if a.get("lon") is not None else a.get("lng")
            is_match = False
            if trail.district_code and a_district and str(a_district) == str(trail.district_code):
                is_match = True
            elif a_lat is not None and a_lon is not None:
                if _haversine_m(lat, lon, float(a_lat), float(a_lon)) <= 5000:
                    is_match = True
            if is_match:
                filtered.append(
                    HazardAlertItem(
                        id=str(a.get("id")) if a.get("id") is not None else None,
                        title=str(a.get("title") or a.get("type") or "Peringatan Bahaya"),
                        severity=str(a.get("severity") or "medium"),
                        description=a.get("description") or a.get("message"),
                        district_code=a_district,
                        lat=float(a_lat) if a_lat is not None else None,
                        lon=float(a_lon) if a_lon is not None else None,
                    )
                )

        return filtered, source, stale

    def get_health_support(self, trail: Trail) -> HealthSupportResponse:
        lat, lon = self._trail_coords(trail)

        # 1. Pharmacies (Kel 2: /api/faskes?kategori=Apotek)
        faskes_key = "kel2:faskes:Apotek"
        f_cached, f_hit, f_stale = _cache_get(faskes_key)
        faskes_raw: List[Dict[str, Any]] = []
        f_source = "fallback"
        f_is_stale = False

        if f_hit and not f_stale:
            faskes_raw = f_cached
            f_source = "cache"
        else:
            data, _ = _fetch_json(
                f"{settings.KEL2_BASE_URL.rstrip('/')}/api/faskes",
                params={"kategori": "Apotek"},
            )
            if data is not None:
                parsed = data if isinstance(data, list) else data.get("data", data.get("faskes", []))
                if isinstance(parsed, list):
                    faskes_raw = parsed
                    _cache_set(faskes_key, faskes_raw, TTL_PHARMACY)
                    f_source = "live"
            elif f_hit and f_cached is not None:
                faskes_raw = f_cached
                f_source = "cache"
                f_is_stale = True

        # 2. Stock summary (Kel 2: /api/public/stok-summary)
        stok_key = "kel2:stok_summary"
        s_cached, s_hit, s_stale = _cache_get(stok_key)
        stok_raw: List[Dict[str, Any]] = []
        if s_hit and not s_stale:
            stok_raw = s_cached
        else:
            headers = {}
            if settings.KEL2_API_KEY:
                headers["X-API-Key"] = settings.KEL2_API_KEY
            data, _ = _fetch_json(
                f"{settings.KEL2_BASE_URL.rstrip('/')}/api/public/stok-summary",
                headers=headers,
            )
            if data is not None:
                parsed = data if isinstance(data, list) else data.get("data", data.get("summary", []))
                if isinstance(parsed, list):
                    stok_raw = parsed
                    _cache_set(stok_key, stok_raw, TTL_PHARMACY)
            elif s_hit and s_cached is not None:
                stok_raw = s_cached

        # Map stock by faskes_id or name
        stock_map: Dict[str, Dict[str, Any]] = {}
        for st in stok_raw:
            key = str(st.get("faskes_id") or st.get("id") or st.get("name") or "").lower()
            if key:
                stock_map[key] = st

        pharmacies: List[PharmacySupportItem] = []
        for f in faskes_raw:
            f_lat = f.get("lat")
            f_lon = f.get("lon") if f.get("lon") is not None else f.get("lng")
            dist_m = None
            if f_lat is not None and f_lon is not None:
                dist_m = round(_haversine_m(lat, lon, float(f_lat), float(f_lon)), 1)

            f_id = str(f.get("id") or "").lower()
            f_name = str(f.get("name") or f.get("nama") or "Apotek")
            st_data = stock_map.get(f_id) or stock_map.get(f_name.lower())

            stock_info = None
            if st_data:
                stock_info = PharmacyStockInfo(
                    p3k=bool(st_data.get("p3k", True)),
                    obat_umum=bool(st_data.get("obat_umum", True)),
                    confidence=float(st_data.get("confidence", 0.5)),
                    updated_at=st_data.get("updated_at"),
                )

            pharmacies.append(
                PharmacySupportItem(
                    name=f_name,
                    address=f.get("address") or f.get("alamat"),
                    distance_m=dist_m,
                    lat=float(f_lat) if f_lat is not None else None,
                    lon=float(f_lon) if f_lon is not None else None,
                    stock=stock_info,
                )
            )

        # Sort nearest first
        pharmacies.sort(key=lambda p: p.distance_m if p.distance_m is not None else 999999.0)
        pharmacies = pharmacies[:5]

        # 3. Hazard alerts
        hazards, h_source, h_stale = self.get_hazard_alerts(trail)
        hazard_label = None
        if h_source == "fallback":
            hazard_label = "data bahaya tidak tersedia"

        overall_source = "live" if (f_source == "live" or h_source == "live") else (
            "cache" if (f_source == "cache" or h_source == "cache") else "fallback"
        )
        return HealthSupportResponse(
            trail_id=trail.id,
            district_code=trail.district_code,
            pharmacies=pharmacies,
            hazard_alerts=hazards,
            hazard_label=hazard_label,
            source=overall_source,
            stale=f_is_stale or h_stale,
        )

    # ------------------------------------------------------------------
    # Kel 1: Katalog Tempat (Bolang API /api/places)
    # ------------------------------------------------------------------
    def _kel1_places(self) -> Tuple[Optional[List[Dict[str, Any]]], str]:
        cache_key = "kel1:places"
        cached, hit, is_stale = _cache_get(cache_key)
        if hit and not is_stale:
            return cached, "cache"

        headers = {"X-API-Key": settings.KEL1_API_KEY} if settings.KEL1_API_KEY else {}
        data, _ = _fetch_json(
            f"{settings.KEL1_BASE_URL.rstrip('/')}/api/places",
            params={"limit": 100},
            headers=headers,
        )
        if isinstance(data, dict) and isinstance(data.get("data"), list):
            _cache_set(cache_key, data["data"], TTL_PLACES)
            return data["data"], "live"
        if hit and cached:
            return cached, "cache"
        return None, "fallback"

    def get_nearby_places(self, trail: Trail, visit_date: Optional[str] = None) -> NearbyPlacesResponse:
        """Places from Kel 1's catalogue that sit close to the trail, ordered by
        distance from the last stop, so visitors can extend their day."""
        if not self._is_bandung(trail) or not trail.waypoints:
            return NearbyPlacesResponse(trail_id=trail.id, source="skipped")

        places, source = self._kel1_places()
        if places is None:
            return NearbyPlacesResponse(trail_id=trail.id, source="fallback")

        try:
            day = datetime.strptime(visit_date, "%Y-%m-%d").date() if visit_date else date.today()
        except ValueError:
            day = date.today()
        day_key = _DAY_KEYS[day.weekday()]

        stops = sorted(trail.waypoints, key=lambda w: w.sequence)
        last = stops[-1]
        items: List[NearbyPlaceItem] = []
        for p in places:
            lat, lon = p.get("lat"), p.get("lon")
            if lat is None or lon is None:
                continue
            nearest = min(_haversine_m(w.lat, w.lon, lat, lon) for w in stops)
            if nearest < PLACE_SAME_AS_STOP_M or nearest > PLACE_RADIUS_M:
                continue
            hours = (p.get("opening_hours") or {}).get(day_key)
            photo = p.get("photo") or {}
            items.append(
                NearbyPlaceItem(
                    id=str(p.get("id")),
                    name=p.get("name") or "",
                    category=p.get("category"),
                    lat=lat,
                    lon=lon,
                    distance_m=round(_haversine_m(last.lat, last.lon, lat, lon)),
                    outdoor=bool(p.get("outdoor")),
                    opens=hours[0] if hours else None,
                    closes=hours[1] if hours else None,
                    closed_today=bool(p.get("opening_hours")) and not hours,
                    visit_min=p.get("default_visit_min"),
                    photo_url=photo.get("url"),
                    photo_credit=photo.get("credit"),
                )
            )
        items.sort(key=lambda i: i.distance_m or 0)
        return NearbyPlacesResponse(trail_id=trail.id, places=items[:6], source=source)
