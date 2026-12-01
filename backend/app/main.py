from contextlib import asynccontextmanager
from typing import Any, Dict
from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.portal import router as portal_router
from app.api.v1.api import api_router
from app.core.config import settings
from app.core.exceptions import AppException
from app.infrastructure.database import Base, engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure database schema is created on startup
    Base.metadata.create_all(bind=engine)
    yield


API_DESCRIPTION = """
Backend Microservice **NusaJalur** untuk Tugas 2 **II3160 Teknologi Sistem Terintegrasi (TST)** — Kelas K01 (Subdomain: `matchabaobei`).

### Informasi Akses & Kredensial Publik
- **Base URL Publik:** `https://matchabaobei.stei.fun/api/v1`
- **Kredensial Integrasi B2B (Kelompok Lain):** Header `X-API-Key: nj_live_matchabaobei_tst2026_secret_key`
- **Akun Demo Aplikasi Mobile:** Email `demo@nusajalur.id` / Password `demo1234`

> **Cara Menguji di Swagger UI:** Klik tombol **Authorize** di kanan atas, lalu masukkan `nj_live_matchabaobei_tst2026_secret_key` pada bagian **X-API-Key** (untuk endpoint B2B `/public/*`) atau JWT Token hasil login pada bagian **HTTPBearer** (untuk endpoint mobile `/trails`, `/passes`, `/users/me/trips`).

---

### Panduan Cepat & Contoh `curl`

#### 1. Health Check
```bash
curl -X GET "https://matchabaobei.stei.fun/api/v1/health"
```

#### 2. Login Akun Demo (Mendapatkan JWT Bearer Token)
```bash
curl -X POST "https://matchabaobei.stei.fun/api/v1/auth/login" \\
  -H "Content-Type: application/json" \\
  -d '{"email": "demo@nusajalur.id", "password": "demo1234"}'
```

#### 3. Integrasi B2B: Destinasi & UMKM Terdekat (`X-API-Key`)
```bash
curl -X GET "https://matchabaobei.stei.fun/api/v1/public/destinations-nearby?lat=-6.1352&lon=106.8133&radius_m=1500" \\
  -H "X-API-Key: nj_live_matchabaobei_tst2026_secret_key"
```

#### 4. Integrasi B2B: Daftar Rute Jalan Kaki Terukur (`X-API-Key`)
```bash
curl -X GET "https://matchabaobei.stei.fun/api/v1/public/measured-trails?min_kcal=150&max_kcal=350" \\
  -H "X-API-Key: nj_live_matchabaobei_tst2026_secret_key"
```
"""


app = FastAPI(
    title="NusaJalur API (matchabaobei)",
    description=API_DESCRIPTION.strip(),
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    servers=[
        {"url": "https://matchabaobei.stei.fun", "description": "Production Gateway (STB Cloudflare Tunnel)"},
        {"url": "http://localhost:8000", "description": "Local Development"},
    ],
    lifespan=lifespan,
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Standard Error Format Handler: {"error": {"code": "...", "message": "..."}}
@app.exception_handler(AppException)
async def app_exception_handler(request: Request, exc: AppException):
    return JSONResponse(
        status_code=exc.status_code,
        headers=exc.headers,
        content={
            "error": {
                "code": exc.code,
                "message": exc.message,
            }
        },
    )


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    code_map = {
        400: "BAD_REQUEST",
        401: "UNAUTHORIZED",
        403: "FORBIDDEN",
        404: "NOT_FOUND",
        405: "METHOD_NOT_ALLOWED",
        422: "UNPROCESSABLE_ENTITY",
        429: "RATE_LIMIT_EXCEEDED",
        500: "INTERNAL_SERVER_ERROR",
    }
    code = code_map.get(exc.status_code, "HTTP_ERROR")
    return JSONResponse(
        status_code=exc.status_code,
        headers=exc.headers,
        content={
            "error": {
                "code": code,
                "message": str(exc.detail),
            }
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    # Build clean human-friendly validation message
    errors = exc.errors()
    error_messages = []
    for err in errors:
        loc = " -> ".join([str(l) for l in err.get("loc", []) if l != "body"])
        msg = err.get("msg", "Input tidak valid")
        error_messages.append(f"{loc}: {msg}" if loc else msg)

    detail_message = "; ".join(error_messages) if error_messages else "Validasi input gagal."

    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "error": {
                "code": "VALIDATION_ERROR",
                "message": detail_message,
            }
        },
    )


@app.exception_handler(Exception)
async def generic_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "error": {
                "code": "INTERNAL_SERVER_ERROR",
                "message": "Terjadi kesalahan internal pada server NusaJalur.",
            }
        },
    )


# Mount API Portal routes (/api/portal, /api, /api/)
app.include_router(portal_router)

# Mount API V1 routes under /api/v1
app.include_router(api_router, prefix=settings.API_V1_PREFIX)


# Root redirect or greeting
@app.get("/", include_in_schema=False)
def root():
    return {
        "service": "NusaJalur Backend Microservice",
        "subdomain": settings.PROJECT_SLUG,
        "portal": "/api/portal",
        "docs": "/api/docs",
        "openapi": "/api/openapi.json",
        "api_v1": f"{settings.API_V1_PREFIX}/health",
    }
