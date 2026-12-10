"""Unit tests with partner APIs mocked (no network). Run: pytest -q"""
import asyncio

import httpx
import pytest
from fastapi.testclient import TestClient

from app import partner_client
from app.config import settings
from app.main import app

KEY = "test-internal-key"


class FakePartners:
    """Routes httpx requests to canned responses, counting calls per path."""

    def __init__(self):
        self.routes = {}
        self.calls = {}

    def set(self, path, handler):
        self.routes[path] = handler

    def __call__(self, request: httpx.Request):
        path = request.url.path
        self.calls[path] = self.calls.get(path, 0) + 1
        handler = self.routes.get(path)
        if handler is None:
            return httpx.Response(404, json={"error": "not mocked"})
        return handler(request)


@pytest.fixture
def partners(monkeypatch, tmp_path):
    fake = FakePartners()
    monkeypatch.setattr(settings, "CACHE_PATH", str(tmp_path / "partner_cache.db"))
    client = httpx.AsyncClient(transport=httpx.MockTransport(fake), timeout=settings.PARTNER_TIMEOUT_SECONDS)
    monkeypatch.setattr(partner_client, "_client", client)
    monkeypatch.setattr(settings, "INTERNAL_KEY", KEY)
    monkeypatch.setattr(settings, "RETRY_DELAY_SECONDS", 0)
    partner_client.cache_clear()
    partner_client.CALL_LOG.clear()
    yield fake
    partner_client.cache_clear(disk=True)


@pytest.fixture
def api():
    return TestClient(app)


H = {"X-Internal-Key": KEY}
BRAGA = (-6.921132, 107.609653)
EVENT = {
    "id": "evt_demo09",
    "name": "Braga Malam Budaya",
    "start_date": "2026-12-12",
    "end_date": "2026-12-12",
    "location": {"lat": -6.9177, "lon": 107.6093},
    "location_text": "Jalan Braga",
    "setting": "outdoor",
    "expected_attendance": 8000,
}


def test_health_is_public(api, partners):
    r = api.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_data_endpoints_require_internal_key(api, partners):
    assert api.get("/v1/cultural-context", params={"lat": 0, "lon": 0}).status_code == 401
    r = api.get("/log", headers={"X-Internal-Key": "salah"})
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "INVALID_INTERNAL_KEY"


def test_refuses_everything_when_key_not_configured(api, partners, monkeypatch):
    monkeypatch.setattr(settings, "INTERNAL_KEY", None)
    r = api.get("/log", headers=H)
    assert r.status_code == 503


def test_kel3_events_normalized_with_attendance(api, partners):
    partners.set("/api/events", lambda req: httpx.Response(200, json={"items": [EVENT]}))
    partners.set("/api/stories/nearby", lambda req: httpx.Response(200, json={"items": []}))
    r = api.get("/v1/cultural-context", params={"lat": BRAGA[0], "lon": BRAGA[1]}, headers=H)
    ev = r.json()["events"]
    assert ev["status"] == "live" and ev["cachedAt"]
    assert ev["items"][0]["expected_attendance"] == 8000
    assert ev["items"][0]["lat"] == -6.9177 and ev["items"][0]["location_name"] == "Jalan Braga"


def test_kel3_called_with_agreed_radius(api, partners):
    seen = {}

    def handler(req):
        seen.update(dict(req.url.params))
        return httpx.Response(200, json={"items": []})

    partners.set("/api/stories/nearby", handler)
    partners.set("/api/events", lambda req: httpx.Response(200, json={"items": []}))
    api.get("/v1/cultural-context", params={"lat": BRAGA[0], "lon": BRAGA[1]}, headers=H)
    assert seen["radius_km"] == "2"


def test_second_call_served_from_cache(api, partners):
    partners.set("/api/events", lambda req: httpx.Response(200, json={"items": [EVENT]}))
    partners.set("/api/stories/nearby", lambda req: httpx.Response(200, json={"items": []}))
    q = {"lat": BRAGA[0], "lon": BRAGA[1]}
    api.get("/v1/cultural-context", params=q, headers=H)
    r = api.get("/v1/cultural-context", params=q, headers=H)
    assert r.json()["events"]["status"] == "cache"
    assert partners.calls["/api/events"] == 1


def test_retry_once_on_5xx_then_success(api, partners):
    replies = iter([httpx.Response(502), httpx.Response(200, json={"items": [EVENT]})])
    partners.set("/api/events", lambda req: next(replies))
    partners.set("/api/stories/nearby", lambda req: httpx.Response(200, json={"items": []}))
    r = api.get("/v1/cultural-context", params={"lat": BRAGA[0], "lon": BRAGA[1]}, headers=H)
    assert r.json()["events"]["status"] == "live"
    assert partners.calls["/api/events"] == 2


def test_no_retry_on_401_and_offline_without_cache(api, partners):
    partners.set("/api/public/faskes", lambda req: httpx.Response(401, json={"error": "bad key"}))
    partners.set("/api/public/hazard-alerts", lambda req: httpx.Response(401, json={"error": "bad key"}))
    r = api.get("/v1/health-support", params={"lat": BRAGA[0], "lon": BRAGA[1]}, headers=H)
    body = r.json()
    assert r.status_code == 200
    assert body["pharmacies"] == {"status": "offline", "cachedAt": None, "error": "HTTP_401", "items": []}
    assert partners.calls["/api/public/faskes"] == 1


def test_timeout_is_retried_then_reported_offline(api, partners):
    def slow(req):
        raise httpx.ReadTimeout("timed out", request=req)

    partners.set("/api/places", slow)
    partners.set("/v1/forecast", slow)
    r = api.get("/v1/places", params={"stops": f"{BRAGA[0]},{BRAGA[1]}"}, headers=H)
    places = r.json()["places"]
    assert places["status"] == "offline" and places["error"] == "TIMEOUT" and places["items"] == []
    assert partners.calls["/api/places"] == 2


def test_stale_copy_served_when_partner_goes_down(api, partners, monkeypatch):
    partners.set("/api/public/hazard-alerts", lambda req: httpx.Response(200, json={"data": [
        {"id": 1, "title": "Banjir", "severity": "high", "lat": -6.92, "lon": 107.61}
    ]}))
    partners.set("/api/public/faskes", lambda req: httpx.Response(200, json={"data": []}))
    partners.set("/api/public/stok-summary", lambda req: httpx.Response(200, json={"data": []}))
    q = {"lat": BRAGA[0], "lon": BRAGA[1]}
    first = api.get("/v1/health-support", params=q, headers=H).json()
    assert first["hazards"]["items"][0]["title"] == "Banjir"

    # Partner dies and the cached copy expires.
    partners.set("/api/public/hazard-alerts", lambda req: httpx.Response(530, text="error code: 1033"))
    for k, (ts, data) in list(partner_client._CACHE.items()):
        partner_client._CACHE[k] = (ts - 10_000, data)
    second = api.get("/v1/health-support", params=q, headers=H).json()
    assert second["hazards"]["status"] == "stale"
    assert second["hazards"]["error"] == "HTTP_530"
    # cachedAt reports when the copy was really fetched (aged above), not the time of this request.
    assert second["hazards"]["cachedAt"] < first["hazards"]["cachedAt"]
    assert second["hazards"]["items"][0]["title"] == "Banjir"


def test_last_good_data_survives_restart(api, partners):
    partners.set("/api/events", lambda req: httpx.Response(200, json={"data": [EVENT]}))
    partners.set("/api/stories/nearby", lambda req: httpx.Response(200, json={"data": []}))
    q = {"lat": BRAGA[0], "lon": BRAGA[1]}
    first = api.get("/v1/cultural-context", params=q, headers=H).json()
    assert first["events"]["status"] == "live"

    # Container restarts (memory empty) while Kel 3 is down: the disk copy is served.
    partner_client.cache_clear()
    partners.set("/api/events", lambda req: httpx.Response(530, text="error code: 1033"))
    partners.set("/api/stories/nearby", lambda req: httpx.Response(530, text="error code: 1033"))
    after = api.get("/v1/cultural-context", params=q, headers=H).json()
    assert after["events"]["status"] in ("cache", "stale")
    assert after["events"]["items"][0]["name"] == "Braga Malam Budaya"
    assert after["events"]["cachedAt"] == first["events"]["cachedAt"]


def test_kel2_uses_public_endpoints_with_api_key(api, partners, monkeypatch):
    monkeypatch.setattr(settings, "KEL2_API_KEY", "kel2-secret")
    seen = []

    def handler(req):
        seen.append((req.url.path, req.headers.get("X-API-Key")))
        return httpx.Response(200, json={"data": []})

    for p in ("/api/public/faskes", "/api/public/stok-summary", "/api/public/hazard-alerts"):
        partners.set(p, handler)
    api.get("/v1/health-support", params={"lat": BRAGA[0], "lon": BRAGA[1]}, headers=H)
    assert {p for p, _ in seen} >= {"/api/public/faskes", "/api/public/hazard-alerts"}
    assert all(k == "kel2-secret" for _, k in seen)


def test_pharmacies_sorted_and_stock_joined(api, partners):
    partners.set("/api/public/faskes", lambda req: httpx.Response(200, json={"data": [
        {"id": "a", "nama": "Apotek Jauh", "lat": -6.95, "lon": 107.65},
        {"id": "b", "nama": "Apotek Dekat", "lat": -6.9215, "lon": 107.6100, "alamat": "Jl. Braga"},
    ]}))
    partners.set("/api/public/stok-summary", lambda req: httpx.Response(200, json={"data": [
        {"faskes_id": "b", "p3k": True, "obat_umum": False, "confidence": 0.8}
    ]}))
    partners.set("/api/public/hazard-alerts", lambda req: httpx.Response(200, json={"data": []}))
    items = api.get("/v1/health-support", params={"lat": BRAGA[0], "lon": BRAGA[1]}, headers=H).json()["pharmacies"]["items"]
    assert [p["name"] for p in items] == ["Apotek Dekat", "Apotek Jauh"]
    assert items[0]["stock"]["p3k"] is True and items[0]["address"] == "Jl. Braga"
    assert items[1]["stock"] is None  # no stock data: say nothing rather than guess


def test_places_filter_and_indoor_first_when_rainy(api, partners):
    catalogue = {"data": [
        {"id": "stop", "name": "Pos sendiri", "lat": BRAGA[0], "lon": BRAGA[1], "outdoor": False},
        {"id": "far", "name": "Terlalu jauh", "lat": -6.80, "lon": 107.60, "outdoor": False},
        {"id": "park", "name": "Taman", "lat": -6.9150, "lon": 107.6090, "outdoor": True},
        {"id": "museum", "name": "Museum", "lat": -6.9100, "lon": 107.6100, "outdoor": False},
    ]}
    partners.set("/api/places", lambda req: httpx.Response(200, json=catalogue))
    partners.set("/v1/forecast", lambda req: httpx.Response(200, json={"daily": {"precipitation_probability_max": [90]}}))
    body = api.get("/v1/places", params={"stops": f"{BRAGA[0]},{BRAGA[1]}"}, headers=H).json()["places"]
    names = [p["name"] for p in body["items"]]
    assert "Pos sendiri" not in names and "Terlalu jauh" not in names
    assert names == ["Museum", "Taman"]  # Museum is farther but indoor, so it comes first in rain
    assert body["rainPriority"] is True


def test_route_context_combines_three_sources(api, partners):
    partners.set("/v1/forecast", lambda req: httpx.Response(200, json={"daily": {"precipitation_probability_max": [35]}}))
    partners.set("/api/events", lambda req: httpx.Response(200, json={"items": [EVENT]}))
    partners.set("/api/public/hazard-alerts", lambda req: httpx.Response(530, text="error code: 1033"))
    body = api.get("/v1/route-context", params={"lat": BRAGA[0], "lon": BRAGA[1]}, headers=H).json()
    assert body["weather"]["data"] == {"probability": 35, "level": "low"}
    assert body["events"]["items"][0]["expected_attendance"] == 8000
    assert body["hazards"]["status"] == "offline" and body["hazards"]["items"] == []


def test_log_records_calls_without_keys(api, partners, monkeypatch):
    monkeypatch.setattr(settings, "KEL2_API_KEY", "kel2-secret")
    partners.set("/api/public/faskes", lambda req: httpx.Response(200, json={"data": []}))
    partners.set("/api/public/stok-summary", lambda req: httpx.Response(200, json={"data": []}))
    partners.set("/api/public/hazard-alerts", lambda req: httpx.Response(200, json={"data": []}))
    api.get("/v1/health-support", params={"lat": BRAGA[0], "lon": BRAGA[1]}, headers=H)
    log = api.get("/log", params={"limit": 10}, headers=H).json()
    assert log["count"] >= 2
    assert all("kel2-secret" not in str(e) for e in log["items"])
    assert {"at", "partner", "request", "status", "latency_ms", "outcome"} <= set(log["items"][0])


def test_bad_stops_rejected(api, partners):
    r = api.get("/v1/places", params={"stops": "bukan-koordinat"}, headers=H)
    assert r.status_code == 422 and r.json()["error"]["code"] == "VALIDATION_ERROR"
