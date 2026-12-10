"""NusaJalur Integration Service (runs outside the STB, on Proxmox CT 101).

Anti-Corruption Layer between NusaJalur and the partner APIs (Kel 1, Kel 2, Kel 3, Open-Meteo).
The core service on the STB calls these endpoints with X-Internal-Key; partner keys stay here.
"""
import asyncio
import hmac
import logging
import time
from contextlib import asynccontextmanager
from typing import List, Optional, Tuple

from fastapi import Depends, FastAPI, Header, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.adapters import kel1_places, kel2_sigap, kel3_kkb, weather
from app.config import settings
from app.geo import today_wib
from app.partner_client import CALL_LOG, close_client, last_outcome_by_partner, now_iso

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
STARTED = time.time()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    await close_client()


app = FastAPI(
    title=settings.SERVICE_NAME,
    version=settings.VERSION,
    description="Lapisan integrasi (Anti-Corruption Layer) NusaJalur untuk API Kel 1, Kel 2, Kel 3, dan Open-Meteo. "
    "Semua endpoint `/v1/*` dan `/log` wajib header `X-Internal-Key`.",
    lifespan=lifespan,
    docs_url="/docs",
    openapi_url="/openapi.json",
)


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message


@app.exception_handler(ApiError)
async def _api_error(_req: Request, exc: ApiError):
    return JSONResponse(status_code=exc.status, content={"error": {"code": exc.code, "message": exc.message}})


@app.exception_handler(RequestValidationError)
async def _validation_error(_req: Request, exc: RequestValidationError):
    first = exc.errors()[0] if exc.errors() else {}
    field = ".".join(str(p) for p in first.get("loc", [])[1:])
    return JSONResponse(
        status_code=422,
        content={"error": {"code": "VALIDATION_ERROR", "message": f"{field}: {first.get('msg', 'input tidak valid')}"}},
    )


def require_internal_key(x_internal_key: Optional[str] = Header(None)) -> None:
    if not settings.INTERNAL_KEY:
        raise ApiError(503, "INTERNAL_KEY_NOT_SET", "INTERNAL_KEY belum diatur di .env integration-service.")
    if not x_internal_key or not hmac.compare_digest(x_internal_key, settings.INTERNAL_KEY):
        raise ApiError(401, "INVALID_INTERNAL_KEY", "Header X-Internal-Key tidak ada atau salah.")


def parse_stops(raw: str) -> List[Tuple[float, float]]:
    stops = []
    for part in raw.split(";"):
        try:
            lat_s, lon_s = part.split(",")
            stops.append((float(lat_s), float(lon_s)))
        except ValueError:
            raise ApiError(422, "VALIDATION_ERROR", "stops harus berformat 'lat,lon;lat,lon' (urut dari pos pertama).")
    if not stops:
        raise ApiError(422, "VALIDATION_ERROR", "stops wajib berisi minimal satu pos.")
    return stops


LAT = Query(..., ge=-90, le=90, description="Lintang titik rute")
LON = Query(..., ge=-180, le=180, description="Bujur titik rute")


# ---------------------------------------------------------------------------
# Public
# ---------------------------------------------------------------------------
@app.get("/health", tags=["Status"], summary="Status layanan (tanpa kunci)")
async def health():
    return {
        "status": "ok",
        "service": settings.SERVICE_NAME,
        "version": settings.VERSION,
        "uptime_s": int(time.time() - STARTED),
        "internal_key_configured": bool(settings.INTERNAL_KEY),
        "partner_keys_configured": {
            "kel1": bool(settings.KEL1_API_KEY),
            "kel2": bool(settings.KEL2_API_KEY),
            "kel3": bool(settings.KEL3_API_KEY),
        },
        "last_call": last_outcome_by_partner(),
        "time": now_iso(),
    }


# ---------------------------------------------------------------------------
# Evidence
# ---------------------------------------------------------------------------
@app.get("/log", tags=["Status"], summary="N panggilan partner terakhir", dependencies=[Depends(require_internal_key)])
async def call_log(limit: int = Query(50, ge=1, le=200)):
    items = list(CALL_LOG)[-limit:][::-1]
    return {"count": len(items), "items": items}


# ---------------------------------------------------------------------------
# Integration endpoints used by the core service
# ---------------------------------------------------------------------------
@app.get(
    "/v1/route-context",
    tags=["Integrasi"],
    summary="Cuaca (Open-Meteo), event (Kel 3) & bahaya (Kel 2) untuk harga dinamis",
    dependencies=[Depends(require_internal_key)],
)
async def route_context(lat: float = LAT, lon: float = LON, date: Optional[str] = Query(None, description="YYYY-MM-DD"), region: Optional[str] = None):
    day = date or today_wib().isoformat()
    w, ev, hz = await asyncio.gather(
        weather.rain_risk(lat, lon, day),
        kel3_kkb.events(lat, lon, day, day),
        kel2_sigap.hazards(lat, lon, region),
    )
    return {"weather": w.envelope(None), "events": ev.envelope([]), "hazards": hz.envelope([])}


@app.get(
    "/v1/cultural-context",
    tags=["Integrasi"],
    summary="Event & kisah budaya di sekitar rute (Kel 3)",
    dependencies=[Depends(require_internal_key)],
)
async def cultural_context(lat: float = LAT, lon: float = LON):
    ev, st = await asyncio.gather(kel3_kkb.events(lat, lon), kel3_kkb.stories(lat, lon))
    return {"events": ev.envelope([]), "stories": st.envelope([])}


@app.get(
    "/v1/health-support",
    tags=["Integrasi"],
    summary="Apotek, stok P3K/obat umum & peringatan bahaya (Kel 2 SIGAP)",
    dependencies=[Depends(require_internal_key)],
)
async def health_support(lat: float = LAT, lon: float = LON, region: Optional[str] = None):
    ph, hz = await asyncio.gather(kel2_sigap.pharmacies(lat, lon), kel2_sigap.hazards(lat, lon, region))
    return {"pharmacies": ph.envelope([]), "hazards": hz.envelope([])}


@app.get(
    "/v1/places",
    tags=["Integrasi"],
    summary="Tempat wisata dalam 2,5 km dari rute (Kel 1); indoor di atas saat hujan",
    dependencies=[Depends(require_internal_key)],
)
async def places(
    stops: str = Query(..., description="Pos rute berurutan: 'lat,lon;lat,lon'"),
    date: Optional[str] = Query(None, description="YYYY-MM-DD, untuk jam buka & prakiraan hujan"),
):
    res = await kel1_places.nearby_places(parse_stops(stops), date)
    return {"places": res.envelope([])}
