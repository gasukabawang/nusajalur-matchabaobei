"""Remote mode of the route-context ACL: partner data comes from the integration service
on Proxmox CT 101 instead of being fetched from the STB.

The STB only forwards and caches. Partner API keys are not needed here; the call is
authenticated with the shared X-Internal-Key. If the integration service cannot be reached,
the last good copy is served (marked stale), otherwise the same neutral fallbacks as local mode:
no rain information, multiplier 1.0, empty lists. Nothing is invented.
"""
import logging
import time
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.application.integration_service import IntegrationService, _cache_get, _cache_set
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
    PharmacySupportItem,
)
from app.domain.schemas.pricing import EventDemandInfo, RainRiskInfo

logger = logging.getLogger("nusajalur.integrations.remote")

TTL_FORWARD = 120  # seconds the STB reuses an answer before asking CT 101 again
CONNECT_TIMEOUT = 4.0  # opening a connection over Tailscale; retried once (nothing was sent yet)

# One shared client keeps connections to CT 101 open (keep-alive), so most requests skip the
# slow part over Tailscale: setting up a new TCP connection. httpx.Client is thread-safe.
_client: Optional[httpx.Client] = None


def _http() -> httpx.Client:
    global _client
    if _client is None:
        _client = httpx.Client(
            timeout=httpx.Timeout(settings.INTEGRATION_TIMEOUT_SECONDS, connect=CONNECT_TIMEOUT),
            limits=httpx.Limits(max_keepalive_connections=4, keepalive_expiry=60),
        )
    return _client


def _source(status: Optional[str]) -> Tuple[str, bool]:
    """Integration-service status -> (source, stale) in NusaJalur's published language."""
    if status == "live":
        return "live", False
    if status == "cache":
        return "cache", False
    if status == "stale":
        return "cache", True
    if status == "skipped":
        return "skipped", False
    return "fallback", False


def _combine(*sources: str) -> str:
    if "live" in sources:
        return "live"
    if "cache" in sources:
        return "cache"
    return "fallback"


class RemoteIntegrationService(IntegrationService):
    """Same interface as IntegrationService; only where the partner data comes from differs."""

    def __init__(self) -> None:
        # Pricing asks for weather, events and hazards in turn; one /v1/route-context answer serves all three.
        self._last_route_context: Optional[Dict[str, Any]] = None
        self._route_context_tried = False
        # Answers (or failures) already received in this request, so an unreachable
        # integration service costs one timeout per request, not one per section.
        self._memo: Dict[str, Optional[Dict[str, Any]]] = {}

    def _get(self, path: str, params: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        key = "remote:" + path + ":" + "&".join(f"{k}={params[k]}" for k in sorted(params))
        if key in self._memo:
            return self._memo[key]
        self._memo[key] = result = self._fetch(key, path, params)
        return result

    def _fetch(self, key: str, path: str, params: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        cached, hit, stale = _cache_get(key)
        if hit and not stale:
            return cached

        url = f"{(settings.INTEGRATION_URL or '').rstrip('/')}{path}"
        headers = {"X-Internal-Key": settings.INTEGRATION_INTERNAL_KEY or ""}
        start = time.time()
        try:
            try:
                resp = _http().get(url, params=params, headers=headers)
            except (httpx.ConnectError, httpx.ConnectTimeout):
                # The connection was never opened, so retrying cannot duplicate anything.
                logger.info("Integration GET %s connect failed, retrying once", path)
                resp = _http().get(url, params=params, headers=headers)
            latency = int((time.time() - start) * 1000)
            logger.info("Integration GET %s status=%s latency=%dms", path, resp.status_code, latency)
            if resp.status_code == 200:
                data = resp.json()
                _cache_set(key, data, TTL_FORWARD)
                return data
        except Exception as exc:  # network, timeout, bad JSON
            logger.warning("Integration GET %s failed (%s)", path, exc)

        if hit and cached is not None:
            # Integration service unreachable: reuse the last answer, marked stale by its sections.
            return {k: ({**v, "status": "stale"} if isinstance(v, dict) and v.get("status") in ("live", "cache") else v) for k, v in cached.items()}
        return None

    @staticmethod
    def _section(body: Optional[Dict[str, Any]], name: str) -> Dict[str, Any]:
        return (body or {}).get(name) or {"status": "offline", "items": [], "data": None}

    # ---- pricing: one call for weather, events and hazards -------------------------------
    def _route_context(self, lat: float, lon: float, visit_date: Optional[str], region: Optional[str]) -> Optional[Dict[str, Any]]:
        params: Dict[str, Any] = {"lat": round(lat, 5), "lon": round(lon, 5)}
        if visit_date:
            params["date"] = visit_date
        if region:
            params["region"] = region
        body = self._get("/v1/route-context", params)
        self._route_context_tried = True
        if body is not None:
            self._last_route_context = body
        return body

    def get_weather_risk(self, lat: float, lon: float, visit_date: Optional[str] = None) -> RainRiskInfo:
        sec = self._section(self._route_context(lat, lon, visit_date, None), "weather")
        source, _ = _source(sec.get("status"))
        data = sec.get("data")
        if not data:
            return RainRiskInfo(probability=0, level="unknown", source="fallback")
        return RainRiskInfo(probability=int(data["probability"]), level=data["level"], source=source)

    def get_event_demand(self, trail: Trail, visit_date: Optional[str] = None) -> EventDemandInfo:
        if not self._is_bandung(trail):
            return EventDemandInfo(source="skipped")
        lat, lon = self._trail_coords(trail)
        sec = self._section(self._route_context(lat, lon, visit_date, None), "events")
        source, _ = _source(sec.get("status"))
        events: List[Dict[str, Any]] = sec.get("items") or []
        if not events:
            return EventDemandInfo(source=source)
        # Pricing rule stays in NusaJalur's core domain: the busiest event sets the multiplier.
        top = max(events, key=lambda e: int(e.get("expected_attendance") or 0))
        attendance = int(top.get("expected_attendance") or 0)
        multiplier = 1.2 if attendance > 2000 else (1.1 if attendance >= 500 else 1.0)
        return EventDemandInfo(
            event_id=top.get("id") or "",
            event_name=top.get("name"),
            expected_attendance=attendance,
            multiplier=multiplier,
            source=source,
        )

    def get_hazard_alerts(self, trail: Trail) -> Tuple[List[HazardAlertItem], str, bool]:
        body = self._last_route_context
        if body is None and not self._route_context_tried:
            lat, lon = self._trail_coords(trail)
            body = self._get("/v1/health-support", self._health_params(trail, lat, lon))
        sec = self._section(body, "hazards")
        source, stale = _source(sec.get("status"))
        return [HazardAlertItem(**h) for h in sec.get("items") or []], source, stale

    # ---- trail detail tabs --------------------------------------------------------------
    @staticmethod
    def _health_params(trail: Trail, lat: float, lon: float) -> Dict[str, Any]:
        params: Dict[str, Any] = {"lat": round(lat, 5), "lon": round(lon, 5)}
        if trail.district_code:
            params["region"] = trail.district_code
        return params

    def get_health_support(self, trail: Trail) -> HealthSupportResponse:
        lat, lon = self._trail_coords(trail)
        body = self._get("/v1/health-support", self._health_params(trail, lat, lon))
        ph, hz = self._section(body, "pharmacies"), self._section(body, "hazards")
        ph_source, ph_stale = _source(ph.get("status"))
        hz_source, hz_stale = _source(hz.get("status"))
        return HealthSupportResponse(
            trail_id=trail.id,
            district_code=trail.district_code,
            pharmacies=[PharmacySupportItem(**p) for p in ph.get("items") or []],
            hazard_alerts=[HazardAlertItem(**h) for h in hz.get("items") or []],
            hazard_label="data bahaya tidak tersedia" if hz_source == "fallback" else None,
            source=_combine(ph_source, hz_source),
            stale=ph_stale or hz_stale,
        )

    def get_cultural_context(self, trail: Trail) -> CulturalContextResponse:
        if not self._is_bandung(trail):
            return CulturalContextResponse(trail_id=trail.id, district_code=trail.district_code, source="skipped")
        lat, lon = self._trail_coords(trail)
        body = self._get("/v1/cultural-context", {"lat": round(lat, 5), "lon": round(lon, 5)})
        ev, st = self._section(body, "events"), self._section(body, "stories")
        ev_source, ev_stale = _source(ev.get("status"))
        st_source, st_stale = _source(st.get("status"))
        return CulturalContextResponse(
            trail_id=trail.id,
            district_code=trail.district_code,
            events=[CulturalEventItem(**{k: e.get(k) for k in CulturalEventItem.model_fields}) for e in ev.get("items") or []],
            stories=[CulturalStoryItem(**{k: s.get(k) for k in CulturalStoryItem.model_fields}) for s in st.get("items") or []],
            source=_combine(ev_source, st_source),
            stale=ev_stale or st_stale,
        )

    def get_nearby_places(self, trail: Trail, visit_date: Optional[str] = None) -> NearbyPlacesResponse:
        if not self._is_bandung(trail) or not trail.waypoints:
            return NearbyPlacesResponse(trail_id=trail.id, source="skipped")
        stops = sorted(trail.waypoints, key=lambda w: w.sequence)
        params: Dict[str, Any] = {"stops": ";".join(f"{w.lat:.6f},{w.lon:.6f}" for w in stops)}
        if visit_date:
            params["date"] = visit_date
        sec = self._section(self._get("/v1/places", params), "places")
        source, _ = _source(sec.get("status"))
        return NearbyPlacesResponse(
            trail_id=trail.id,
            places=[NearbyPlaceItem(**p) for p in sec.get("items") or []],
            source=source,
        )


def get_integration_service() -> IntegrationService:
    """INTEGRATION_MODE=remote uses CT 101; anything else keeps the original in-process ACL.

    Switching back is a one-line change in the STB .env, so the move is reversible.
    """
    if (settings.INTEGRATION_MODE or "local").lower() == "remote" and settings.INTEGRATION_URL:
        return RemoteIntegrationService()
    return IntegrationService()
