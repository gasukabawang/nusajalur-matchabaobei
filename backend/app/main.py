import html
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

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
    docs_url=None,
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


# Mount API V1 routes under /api/v1
app.include_router(api_router, prefix=settings.API_V1_PREFIX)


def render_unified_docs_html() -> str:
    """Render unified B2B Integration Portal + Interactive Swagger UI HTML."""
    api_key = html.escape(settings.DEFAULT_API_KEY)
    base_url = html.escape(settings.BASE_URL.rstrip("/"))
    api_base_v1 = f"{base_url}{settings.API_V1_PREFIX}"

    return f"""<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>NusaJalur API &amp; B2B Integration Portal (matchabaobei)</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css" />
  <style>
    :root {{
      --sage-dark: #2E5A44;
      --sage-mid: #3D7A5F;
      --sage-light: #5B9E7B;
      --sage-pale: #EDF5EE;
      --sage-border: #D4E4D8;
      --cream-bg: #FAF8F5;
      --cream-alt: #F3EFE7;
      --surface: #FFFFFF;
      --text-main: #1A2E22;
      --text-muted: #587062;
      --amber: #B45309;
      --amber-bg: #FEF3C7;
      --sky: #1D6F91;
      --sky-bg: #E0F2FE;
      --code-bg: #18271F;
      --code-text: #E6F4EC;
      --shadow: 0 8px 24px rgba(46, 90, 68, 0.07);
    }}

    body {{
      margin: 0;
      padding: 0;
      background-color: var(--cream-bg);
      color: var(--text-main);
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
    }}

    .portal-shell, .portal-shell * {{
      box-sizing: border-box;
    }}

    .portal-hero {{
      background: linear-gradient(135deg, #234735 0%, var(--sage-dark) 55%, var(--sage-mid) 100%);
      color: #FAF8F5;
      padding: 36px 20px 52px;
      border-bottom: 4px solid var(--sage-light);
    }}

    .portal-container {{
      max-width: 1120px;
      margin: 0 auto;
    }}

    .badge-row {{
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin-bottom: 12px;
    }}

    .status-badge {{
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.25);
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 12.5px;
      font-weight: 600;
    }}

    .pulse-dot {{
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background-color: #6EE7B7;
      animation: portalPulse 2s infinite;
    }}

    @keyframes portalPulse {{
      0% {{ box-shadow: 0 0 0 0 rgba(110, 231, 183, 0.7); }}
      70% {{ box-shadow: 0 0 0 8px rgba(110, 231, 183, 0); }}
      100% {{ box-shadow: 0 0 0 0 rgba(110, 231, 183, 0); }}
    }}

    .portal-hero h1 {{
      margin: 0 0 8px;
      font-size: clamp(1.5rem, 3vw, 2.1rem);
      font-weight: 800;
      letter-spacing: -0.02em;
    }}

    .portal-hero p {{
      margin: 0 0 20px;
      color: #DCECE2;
      max-width: 780px;
      font-size: 14.5px;
      line-height: 1.55;
    }}

    .hero-actions {{
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }}

    .portal-btn {{
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 9px 16px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      transition: all 0.16s ease;
    }}

    .portal-btn-light {{
      background: #FAF8F5;
      color: var(--sage-dark);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
    }}

    .portal-btn-light:hover {{ background: #FFFFFF; transform: translateY(-1px); }}

    .portal-btn-outline {{
      background: rgba(255, 255, 255, 0.1);
      color: #FAF8F5;
      border: 1px solid rgba(255, 255, 255, 0.35);
    }}

    .portal-btn-outline:hover {{ background: rgba(255, 255, 255, 0.18); }}

    .portal-main {{
      padding: 0 20px 32px;
      margin-top: -26px;
    }}

    .grid-2 {{
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(310px, 1fr));
      gap: 18px;
      margin-bottom: 20px;
    }}

    .portal-card {{
      background: var(--surface);
      border: 1px solid var(--sage-border);
      border-radius: 16px;
      padding: 22px;
      box-shadow: var(--shadow);
      margin-bottom: 20px;
    }}

    .grid-2 .portal-card {{
      margin-bottom: 0;
    }}

    .card-header {{
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
    }}

    .card-title {{
      margin: 0;
      font-size: 16.5px;
      font-weight: 700;
      color: var(--text-main);
    }}

    .card-subtitle {{
      margin: 3px 0 0;
      font-size: 13px;
      color: var(--text-muted);
    }}

    .pill {{
      display: inline-flex;
      align-items: center;
      padding: 4px 10px;
      border-radius: 8px;
      font-size: 11.5px;
      font-weight: 700;
      white-space: nowrap;
    }}

    .pill-sage {{ background: var(--sage-pale); color: var(--sage-dark); border: 1px solid var(--sage-border); }}
    .pill-amber {{ background: var(--amber-bg); color: var(--amber); }}
    .pill-sky {{ background: var(--sky-bg); color: var(--sky); }}

    .cred-row {{
      margin-bottom: 10px;
    }}

    .cred-label {{
      display: block;
      font-size: 11.5px;
      font-weight: 700;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin-bottom: 4px;
    }}

    .secret-box {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      background: var(--cream-alt);
      border: 1px solid var(--sage-border);
      border-radius: 10px;
      padding: 9px 12px;
    }}

    .mono {{
      font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12.5px;
      color: var(--text-main);
      word-break: break-all;
    }}

    .btn-copy {{
      background: var(--sage-dark);
      color: #FFFFFF;
      border: none;
      padding: 7px 12px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      font-family: inherit;
      transition: background 0.15s ease;
    }}

    .btn-copy:hover {{ background: var(--sage-mid); }}
    .btn-copy.copied {{ background: #15803D; }}

    .info-box {{
      background: var(--sage-pale);
      border-left: 4px solid var(--sage-dark);
      border-radius: 6px;
      padding: 9px 12px;
      font-size: 12.5px;
      color: var(--text-main);
      margin-top: 10px;
      line-height: 1.5;
    }}

    .tester-item {{
      border: 1px solid var(--sage-border);
      border-radius: 12px;
      padding: 15px;
      margin-top: 14px;
      background: #FCFBF9;
    }}

    .tester-top {{
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 8px;
    }}

    .tester-meta {{
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }}

    .method-badge {{
      font-family: 'JetBrains Mono', monospace;
      font-size: 11.5px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 6px;
      background: #DCFCE7;
      color: #166534;
    }}

    .tester-path {{
      font-family: 'JetBrains Mono', monospace;
      font-size: 13px;
      font-weight: 600;
      color: var(--text-main);
      word-break: break-all;
    }}

    .tester-desc {{
      margin: 0 0 8px;
      font-size: 13px;
      color: var(--text-muted);
    }}

    .tester-actions {{
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }}

    .btn-run {{
      background: var(--sage-dark);
      color: #FFFFFF;
      border: none;
      padding: 7px 13px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      font-family: inherit;
    }}

    .btn-run:hover {{ background: var(--sage-mid); }}
    .btn-run:disabled {{ opacity: 0.65; cursor: wait; }}

    .btn-sec {{
      background: var(--surface);
      color: var(--text-main);
      border: 1px solid var(--sage-border);
      padding: 7px 11px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      font-family: inherit;
    }}

    .btn-sec:hover {{ background: var(--cream-alt); }}
    .btn-sec.copied {{ background: #DCFCE7; border-color: #86EFAC; color: #166534; }}

    pre.portal-code {{
      margin: 8px 0 0;
      background: var(--code-bg);
      color: var(--code-text);
      padding: 12px 14px;
      border-radius: 10px;
      overflow-x: auto;
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
      line-height: 1.5;
    }}

    .resp-panel {{
      display: none;
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px dashed var(--sage-border);
    }}

    .resp-panel.visible {{ display: block; }}

    .resp-meta {{
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);
      margin-bottom: 4px;
    }}

    .status-ok {{ color: #15803D; }}
    .status-err {{ color: #B91C1C; }}

    .swagger-section {{
      padding: 0 20px 56px;
    }}

    .swagger-card {{
      max-width: 1120px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 1px solid var(--sage-border);
      border-radius: 16px;
      box-shadow: var(--shadow);
      overflow: hidden;
    }}

    .swagger-card-head {{
      background: var(--sage-pale);
      border-bottom: 1px solid var(--sage-border);
      padding: 16px 22px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }}

    .swagger-card-head h2 {{
      margin: 0;
      font-size: 16.5px;
      font-weight: 700;
      color: var(--sage-dark);
    }}

    .swagger-card-head span {{
      font-size: 12.5px;
      color: var(--text-muted);
    }}

    #swagger-ui {{
      padding: 8px 12px 24px;
    }}

    @media (max-width: 640px) {{
      .portal-card {{ padding: 16px; }}
      .secret-box {{ flex-direction: column; align-items: stretch; }}
      .btn-copy {{ width: 100%; }}
    }}
  </style>
</head>
<body>
  <div class="portal-shell">
    <header class="portal-hero">
      <div class="portal-container">
        <div class="badge-row">
          <span class="status-badge"><span class="pulse-dot"></span> Production Live · Kelas K01</span>
          <span class="status-badge">II3160 Teknologi Sistem Terintegrasi</span>
        </div>
        <h1>NusaJalur API &amp; B2B Integration Portal (matchabaobei)</h1>
        <p>
          Portal terpadu kredensial B2B, pengujian endpoint langsung, dan dokumentasi interaktif Swagger UI untuk integrasi layanan wisata jalan kaki budaya NusaJalur (Bandung &amp; Jakarta). Base URL: <code style="color:#fff;font-family:'JetBrains Mono',monospace;">{api_base_v1}</code>
        </p>
        <div class="hero-actions">
          <a href="#swagger-section" class="portal-btn portal-btn-light">📘 Jelajahi Swagger UI di Bawah</a>
          <a href="/api/openapi.json" class="portal-btn portal-btn-outline">📄 OpenAPI JSON</a>
          <a href="/api/redoc" class="portal-btn portal-btn-outline">📑 ReDoc</a>
        </div>
      </div>
    </header>

    <main class="portal-main">
      <div class="portal-container">
        <div class="grid-2">
          <!-- Kartu External B2B API Key -->
          <section class="portal-card">
            <div class="card-header">
              <div>
                <h2 class="card-title">External B2B API Key (X-API-Key)</h2>
                <p class="card-subtitle">Kredensial integrasi server-to-server antar kelompok</p>
              </div>
              <span class="pill pill-amber">X-API-Key</span>
            </div>

            <div class="cred-row">
              <span class="cred-label">API Key</span>
              <div class="secret-box">
                <code class="mono">{api_key}</code>
                <button type="button" class="btn-copy" onclick="copyText('{api_key}', this, 'Copy Key')">Copy Key</button>
              </div>
            </div>

            <div class="cred-row">
              <span class="cred-label">Header Wajib</span>
              <div class="secret-box">
                <code class="mono">X-API-Key: {api_key}</code>
                <button type="button" class="btn-copy" onclick="copyText('X-API-Key: {api_key}', this, 'Copy')">Copy</button>
              </div>
            </div>

            <div class="info-box">
              Gunakan tombol <strong>Authorize</strong> pada Swagger UI di bawah dan tempel key ini ke skema <code>X-API-Key</code> untuk menguji endpoint <code>/api/v1/public/*</code>.
            </div>
          </section>

          <!-- Kartu Akun Demo Mobile -->
          <section class="portal-card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Akun Demo Mobile (JWT Bearer)</h2>
                <p class="card-subtitle">Kredensial login aplikasi untuk memperoleh JWT Token</p>
              </div>
              <span class="pill pill-sky">JWT Bearer</span>
            </div>

            <div class="cred-row">
              <span class="cred-label">Email</span>
              <div class="secret-box">
                <code class="mono">demo@nusajalur.id</code>
                <button type="button" class="btn-copy" onclick="copyText('demo@nusajalur.id', this, 'Copy')">Copy</button>
              </div>
            </div>

            <div class="cred-row">
              <span class="cred-label">Password</span>
              <div class="secret-box">
                <code class="mono">demo1234</code>
                <button type="button" class="btn-copy" onclick="copyText('demo1234', this, 'Copy')">Copy</button>
              </div>
            </div>

            <div class="info-box">
              Kirim <code>POST /api/v1/auth/login</code> untuk mendapatkan <code>access_token</code>, lalu tempel pada skema <code>HTTPBearer</code> di tombol <strong>Authorize</strong>.
            </div>
          </section>
        </div>

        <!-- Panel Quick cURL & Live Tester -->
        <section class="portal-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Quick cURL &amp; Live Tester</h2>
              <p class="card-subtitle">Salin perintah cURL atau klik <strong>Test Live</strong> untuk menguji langsung respons JSON dari server</p>
            </div>
            <span class="pill pill-sage">Live Fetch</span>
          </div>
          <div id="quick-tester-list"></div>
        </section>
      </div>
    </main>
  </div>

  <!-- Interactive Swagger UI Lengkap -->
  <section class="swagger-section" id="swagger-section">
    <div class="swagger-card">
      <div class="swagger-card-head">
        <h2>Interactive Swagger UI — NusaJalur API v1</h2>
        <span>Skema: <code>/api/openapi.json</code> · Gunakan tombol <strong>Authorize</strong> untuk <code>X-API-Key</code> &amp; <code>HTTPBearer</code></span>
      </div>
      <div id="swagger-ui"></div>
    </div>
  </section>

  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    const API_KEY = {api_key!r};
    const PROD_BASE = {base_url!r};

    const QUICK_TESTS = [
      {{
        id: 'health',
        path: '/api/v1/health',
        authLabel: 'Tanpa Auth',
        authClass: 'pill-sage',
        useApiKey: false,
        desc: 'Memeriksa status kesehatan microservice NusaJalur.',
        curl: `curl -X GET "${{PROD_BASE}}/api/v1/health"`
      }},
      {{
        id: 'nearby',
        path: '/api/v1/public/destinations-nearby?lat=-6.1352&lon=106.8133&radius_m=1500',
        authLabel: 'X-API-Key',
        authClass: 'pill-amber',
        useApiKey: true,
        desc: 'Mencari pos wisata & UMKM terdekat (contoh: kawasan Kota Tua Jakarta, radius 1.500m).',
        curl: `curl -X GET "${{PROD_BASE}}/api/v1/public/destinations-nearby?lat=-6.1352&lon=106.8133&radius_m=1500" \\\\\n  -H "X-API-Key: ${{API_KEY}}"`
      }},
      {{
        id: 'measured',
        path: '/api/v1/public/measured-trails?min_kcal=150&max_kcal=350',
        authLabel: 'X-API-Key',
        authClass: 'pill-amber',
        useApiKey: true,
        desc: 'Mengambil daftar rute jalan kaki budaya terukur (jarak, durasi, langkah, kalori).',
        curl: `curl -X GET "${{PROD_BASE}}/api/v1/public/measured-trails?min_kcal=150&max_kcal=350" \\\\\n  -H "X-API-Key: ${{API_KEY}}"`
      }}
    ];

    function escapeHtml(str) {{
      return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }}

    async function copyText(text, btn, defaultLabel) {{
      try {{
        if (navigator.clipboard && window.isSecureContext) {{
          await navigator.clipboard.writeText(text);
        }} else {{
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        }}
        btn.textContent = 'Copied!';
        btn.classList.add('copied');
        setTimeout(() => {{
          btn.textContent = defaultLabel;
          btn.classList.remove('copied');
        }}, 1600);
      }} catch (err) {{
        alert('Gagal menyalin: ' + err);
      }}
    }}

    async function testLive(id) {{
      const item = QUICK_TESTS.find((t) => t.id === id);
      if (!item) return;

      const btn = document.getElementById(`test-btn-${{id}}`);
      const panel = document.getElementById(`resp-panel-${{id}}`);
      const statusEl = document.getElementById(`resp-status-${{id}}`);
      const timeEl = document.getElementById(`resp-time-${{id}}`);
      const bodyEl = document.getElementById(`resp-body-${{id}}`);

      btn.disabled = true;
      btn.textContent = 'Testing...';
      panel.classList.add('visible');
      statusEl.textContent = 'Mengirim request...';
      statusEl.className = '';
      timeEl.textContent = '';
      bodyEl.textContent = 'Loading...';

      const started = performance.now();
      try {{
        const headers = {{ 'Accept': 'application/json' }};
        if (item.useApiKey) headers['X-API-Key'] = API_KEY;

        const res = await fetch(window.location.origin + item.path, {{ method: 'GET', headers }});
        const elapsed = Math.round(performance.now() - started);
        const raw = await res.text();
        let formatted = raw;
        try {{
          formatted = JSON.stringify(JSON.parse(raw), null, 2);
        }} catch (_) {{}}

        statusEl.textContent = `HTTP ${{res.status}} ${{res.statusText || ''}}`.trim();
        statusEl.className = res.ok ? 'status-ok' : 'status-err';
        timeEl.textContent = `${{elapsed}} ms`;
        bodyEl.textContent = formatted;
      }} catch (err) {{
        statusEl.textContent = 'Request Error';
        statusEl.className = 'status-err';
        bodyEl.textContent = String(err);
      }} finally {{
        btn.disabled = false;
        btn.textContent = '▶ Test Live';
      }}
    }}

    function renderQuickTests() {{
      const root = document.getElementById('quick-tester-list');
      root.innerHTML = QUICK_TESTS.map((item) => `
        <div class="tester-item">
          <div class="tester-top">
            <div class="tester-meta">
              <span class="method-badge">GET</span>
              <span class="tester-path">${{escapeHtml(item.path)}}</span>
              <span class="pill ${{item.authClass}}">${{item.authLabel}}</span>
            </div>
            <div class="tester-actions">
              <button type="button" class="btn-sec" id="copy-curl-${{item.id}}">Copy cURL</button>
              <button type="button" class="btn-run" id="test-btn-${{item.id}}" onclick="testLive('${{item.id}}')">▶ Test Live</button>
            </div>
          </div>
          <p class="tester-desc">${{item.desc}}</p>
          <pre class="portal-code">${{escapeHtml(item.curl)}}</pre>
          <div class="resp-panel" id="resp-panel-${{item.id}}">
            <div class="resp-meta">
              <span id="resp-status-${{item.id}}"></span>
              <span id="resp-time-${{item.id}}"></span>
            </div>
            <pre class="portal-code" id="resp-body-${{item.id}}"></pre>
          </div>
        </div>
      `).join('');

      QUICK_TESTS.forEach((item) => {{
        const copyBtn = document.getElementById(`copy-curl-${{item.id}}`);
        copyBtn.addEventListener('click', () => copyText(item.curl, copyBtn, 'Copy cURL'));
      }});
    }}

    renderQuickTests();

    window.addEventListener('load', () => {{
      window.ui = SwaggerUIBundle({{
        url: '/api/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        persistAuthorization: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIBundle.SwaggerUIStandalonePreset,
        ],
        layout: 'BaseLayout',
      }});
    }});
  </script>
</body>
</html>
"""


@app.get("/api/docs", response_class=HTMLResponse, include_in_schema=False)
def custom_swagger_portal() -> HTMLResponse:
    """Serve unified B2B integration portal and interactive Swagger UI."""
    return HTMLResponse(content=render_unified_docs_html())


@app.get("/", include_in_schema=False)
@app.get("/api", include_in_schema=False)
@app.get("/api/", include_in_schema=False)
def redirect_to_docs() -> RedirectResponse:
    """Redirect root and /api entrypoints to unified /api/docs portal."""
    return RedirectResponse(url="/api/docs", status_code=status.HTTP_307_TEMPORARY_REDIRECT)
