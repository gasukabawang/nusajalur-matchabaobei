import html
from fastapi import APIRouter
from fastapi.responses import HTMLResponse

from app.core.config import settings

router = APIRouter()


def render_portal_html() -> str:
    """Render interactive NusaJalur API & B2B Integration Portal HTML."""
    api_key = html.escape(settings.DEFAULT_API_KEY)
    base_url = html.escape(settings.BASE_URL.rstrip("/"))
    api_base_v1 = f"{base_url}{settings.API_V1_PREFIX}"

    return f"""<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>NusaJalur External Integration &amp; API Portal (matchabaobei)</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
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

    * {{
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }}

    body {{
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background-color: var(--cream-bg);
      color: var(--text-main);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }}

    .hero {{
      background: linear-gradient(135deg, #234735 0%, var(--sage-dark) 55%, var(--sage-mid) 100%);
      color: #FAF8F5;
      padding: 40px 20px 56px;
      border-bottom: 4px solid var(--sage-light);
    }}

    .container {{
      max-width: 1080px;
      margin: 0 auto;
    }}

    .badge-row {{
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin-bottom: 14px;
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
      letter-spacing: 0.2px;
    }}

    .pulse-dot {{
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background-color: #6EE7B7;
      box-shadow: 0 0 0 0 rgba(110, 231, 183, 0.7);
      animation: pulse 2s infinite;
    }}

    @keyframes pulse {{
      0% {{ box-shadow: 0 0 0 0 rgba(110, 231, 183, 0.7); }}
      70% {{ box-shadow: 0 0 0 8px rgba(110, 231, 183, 0); }}
      100% {{ box-shadow: 0 0 0 0 rgba(110, 231, 183, 0); }}
    }}

    .hero h1 {{
      font-size: clamp(1.55rem, 3vw, 2.2rem);
      font-weight: 800;
      letter-spacing: -0.02em;
      margin-bottom: 10px;
    }}

    .hero p {{
      color: #DCECE2;
      max-width: 760px;
      font-size: 15px;
      margin-bottom: 22px;
    }}

    .hero-actions {{
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
    }}

    .btn {{
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 10px 18px;
      border-radius: 10px;
      font-size: 13.5px;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      border: 1px solid transparent;
      transition: all 0.18s ease;
      font-family: inherit;
    }}

    .btn-primary-light {{
      background-color: #FAF8F5;
      color: var(--sage-dark);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
    }}

    .btn-primary-light:hover {{
      background-color: #FFFFFF;
      transform: translateY(-1px);
    }}

    .btn-outline-light {{
      background-color: rgba(255, 255, 255, 0.1);
      color: #FAF8F5;
      border-color: rgba(255, 255, 255, 0.35);
    }}

    .btn-outline-light:hover {{
      background-color: rgba(255, 255, 255, 0.18);
    }}

    .main-content {{
      padding: 0 20px 64px;
      margin-top: -28px;
    }}

    .grid-2 {{
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 20px;
      margin-bottom: 24px;
    }}

    .card {{
      background: var(--surface);
      border: 1px solid var(--sage-border);
      border-radius: 16px;
      padding: 24px;
      box-shadow: var(--shadow);
    }}

    .card-header {{
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 14px;
    }}

    .card-title {{
      font-size: 17px;
      font-weight: 700;
      color: var(--text-main);
    }}

    .card-subtitle {{
      font-size: 13.5px;
      color: var(--text-muted);
      margin-top: 2px;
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

    .secret-box {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      background: var(--cream-alt);
      border: 1px solid var(--sage-border);
      border-radius: 10px;
      padding: 10px 12px;
      margin: 10px 0;
    }}

    .mono {{
      font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 13px;
      color: var(--text-main);
      word-break: break-all;
    }}

    .btn-copy {{
      background: var(--sage-dark);
      color: #FFFFFF;
      border: none;
      padding: 7px 12px;
      border-radius: 8px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s ease;
      font-family: inherit;
    }}

    .btn-copy:hover {{
      background: var(--sage-mid);
    }}

    .btn-copy.copied {{
      background: #15803D;
    }}

    .cred-row {{
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-bottom: 10px;
    }}

    .cred-label {{
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }}

    .info-box {{
      background: var(--sage-pale);
      border-left: 4px solid var(--sage-dark);
      border-radius: 6px;
      padding: 10px 14px;
      font-size: 13px;
      color: var(--text-main);
      margin-top: 12px;
    }}

    .tester-section-header {{
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 18px;
    }}

    .jwt-indicator {{
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: var(--cream-alt);
      border: 1px solid var(--sage-border);
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 12.5px;
      color: var(--text-muted);
    }}

    .jwt-indicator.ready {{
      background: var(--sage-pale);
      color: var(--sage-dark);
      font-weight: 600;
    }}

    .endpoint-item {{
      border: 1px solid var(--sage-border);
      border-radius: 14px;
      padding: 18px;
      margin-bottom: 16px;
      background: #FCFBF9;
    }}

    .endpoint-item:last-child {{
      margin-bottom: 0;
    }}

    .endpoint-top {{
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 10px;
    }}

    .endpoint-meta {{
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
    }}

    .method {{
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
      font-weight: 700;
      padding: 4px 9px;
      border-radius: 6px;
      letter-spacing: 0.5px;
    }}

    .method-get {{ background: #DCFCE7; color: #166534; }}
    .method-post {{ background: #DBEAFE; color: #1E40AF; }}

    .endpoint-path {{
      font-family: 'JetBrains Mono', monospace;
      font-size: 13.5px;
      font-weight: 600;
      color: var(--text-main);
      word-break: break-all;
    }}

    .endpoint-desc {{
      font-size: 13.5px;
      color: var(--text-muted);
      margin-bottom: 12px;
    }}

    .endpoint-actions {{
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }}

    .btn-run {{
      background: var(--sage-dark);
      color: #FFFFFF;
      border: none;
      padding: 7px 14px;
      border-radius: 8px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-family: inherit;
      transition: background 0.15s ease;
    }}

    .btn-run:hover {{ background: var(--sage-mid); }}
    .btn-run:disabled {{ opacity: 0.65; cursor: wait; }}

    .btn-secondary {{
      background: var(--surface);
      color: var(--text-main);
      border: 1px solid var(--sage-border);
      padding: 7px 12px;
      border-radius: 8px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      font-family: inherit;
      transition: background 0.15s ease;
    }}

    .btn-secondary:hover {{ background: var(--cream-alt); }}
    .btn-secondary.copied {{
      background: #DCFCE7;
      border-color: #86EFAC;
      color: #166534;
    }}

    pre.code-block {{
      background: var(--code-bg);
      color: var(--code-text);
      padding: 14px 16px;
      border-radius: 10px;
      overflow-x: auto;
      font-family: 'JetBrains Mono', monospace;
      font-size: 12.5px;
      line-height: 1.55;
      margin-top: 8px;
    }}

    .response-panel {{
      display: none;
      margin-top: 12px;
      border-top: 1px dashed var(--sage-border);
      padding-top: 12px;
    }}

    .response-panel.visible {{
      display: block;
    }}

    .response-meta {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12px;
      font-weight: 600;
      margin-bottom: 6px;
      color: var(--text-muted);
    }}

    .status-ok {{ color: #15803D; }}
    .status-err {{ color: #B91C1C; }}

    footer {{
      text-align: center;
      padding: 24px 20px 36px;
      color: var(--text-muted);
      font-size: 13px;
    }}

    footer a {{
      color: var(--sage-dark);
      font-weight: 600;
      text-decoration: none;
    }}

    footer a:hover {{
      text-decoration: underline;
    }}

    @media (max-width: 640px) {{
      .card {{ padding: 18px; }}
      .secret-box {{ flex-direction: column; align-items: stretch; }}
      .btn-copy {{ width: 100%; }}
    }}
  </style>
</head>
<body>
  <header class="hero">
    <div class="container">
      <div class="badge-row">
        <span class="status-badge">
          <span class="pulse-dot"></span>
          Production Live · Kelas K01
        </span>
        <span class="status-badge">II3160 Teknologi Sistem Terintegrasi</span>
      </div>
      <h1>NusaJalur External Integration &amp; API Portal (matchabaobei)</h1>
      <p>
        Portal dokumentasi, kredensial, dan pengujian langsung (<em>live API tester</em>) untuk layanan wisata jalan kaki budaya terukur NusaJalur (Bandung &amp; Jakarta). Base URL Produksi: <code style="color:#fff;font-family:'JetBrains Mono',monospace;">{api_base_v1}</code>
      </p>
      <div class="hero-actions">
        <a href="/api/docs" class="btn btn-primary-light">📘 Buka Swagger UI (/api/docs)</a>
        <a href="/api/openapi.json" class="btn btn-outline-light">📄 OpenAPI JSON (/api/openapi.json)</a>
        <a href="/api/redoc" class="btn btn-outline-light">📑 ReDoc (/api/redoc)</a>
      </div>
    </div>
  </header>

  <main class="main-content">
    <div class="container">
      <div class="grid-2">
        <!-- Kartu 1: External B2B API Key -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">1. External B2B API Key</h2>
              <p class="card-subtitle">Untuk integrasi server-to-server antar kelompok</p>
            </div>
            <span class="pill pill-amber">X-API-Key</span>
          </div>

          <div class="cred-row">
            <span class="cred-label">API Key Produksi / Testing</span>
            <div class="secret-box">
              <code class="mono" id="b2b-api-key">{api_key}</code>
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
            Gunakan header <strong>X-API-Key</strong> untuk mengakses endpoint B2B:
            <code>/api/v1/public/destinations-nearby</code> dan <code>/api/v1/public/measured-trails</code>.
          </div>
        </section>

        <!-- Kartu 2: Akun Demo Mobile (JWT Bearer) -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">2. Akun Demo Pengguna Mobile</h2>
              <p class="card-subtitle">Untuk memperoleh JWT Bearer Token via login</p>
            </div>
            <span class="pill pill-sky">JWT Bearer</span>
          </div>

          <div class="cred-row">
            <span class="cred-label">Email Akun Demo</span>
            <div class="secret-box">
              <code class="mono" id="demo-email">demo@nusajalur.id</code>
              <button type="button" class="btn-copy" onclick="copyText('demo@nusajalur.id', this, 'Copy')">Copy</button>
            </div>
          </div>

          <div class="cred-row">
            <span class="cred-label">Password Akun Demo</span>
            <div class="secret-box">
              <code class="mono" id="demo-password">demo1234</code>
              <button type="button" class="btn-copy" onclick="copyText('demo1234', this, 'Copy')">Copy</button>
            </div>
          </div>

          <div class="info-box">
            Kirim <code>POST /api/v1/auth/login</code> untuk mendapatkan <code>access_token</code>, lalu kirim header
            <code>Authorization: Bearer &lt;token&gt;</code> pada endpoint pengguna (<code>/trails</code>, <code>/passes</code>, <code>/users/me/trips</code>).
          </div>
        </section>
      </div>

      <!-- Kartu 3: Panduan & Contoh Request (cURL + Live Tester) -->
      <section class="card">
        <div class="tester-section-header">
          <div>
            <h2 class="card-title">3. Panduan &amp; Contoh Request (cURL + Live Tester)</h2>
            <p class="card-subtitle">Klik <strong>Uji Live (Run)</strong> untuk memanggil endpoint langsung ke server dan melihat response JSON real-time.</p>
          </div>
          <div id="jwt-status-pill" class="jwt-indicator">
            <span id="jwt-status-text">JWT Session: Belum login (otomatis login saat uji /trails)</span>
          </div>
        </div>

        <div id="endpoints-list"></div>
      </section>
    </div>
  </main>

  <footer>
    NusaJalur Microservice (Tim <strong>matchabaobei</strong> · Kelas K01) ·
    <a href="/api/docs">Swagger UI</a> ·
    <a href="/api/openapi.json">OpenAPI 3.1</a> ·
    <a href="/api/v1/health">Health Check</a>
  </footer>

  <script>
    const API_KEY = {api_key!r};
    const PROD_BASE = {base_url!r};
    let cachedJwtToken = null;

    const ENDPOINTS = [
      {{
        id: 'health',
        method: 'GET',
        path: '/api/v1/health',
        authLabel: 'Tanpa Auth',
        authClass: 'pill-sage',
        desc: 'Memeriksa status kesehatan server dan ketersediaan microservice NusaJalur.',
        curl: `curl -X GET "${{PROD_BASE}}/api/v1/health"`
      }},
      {{
        id: 'login',
        method: 'POST',
        path: '/api/v1/auth/login',
        authLabel: 'Public Auth',
        authClass: 'pill-sky',
        desc: 'Login menggunakan akun demo untuk memperoleh JWT Bearer Token (access_token).',
        body: {{ email: 'demo@nusajalur.id', password: 'demo1234' }},
        curl: `curl -X POST "${{PROD_BASE}}/api/v1/auth/login" \\\\\n  -H "Content-Type: application/json" \\\\\n  -d '{{"email": "demo@nusajalur.id", "password": "demo1234"}}'`
      }},
      {{
        id: 'nearby',
        method: 'GET',
        path: '/api/v1/public/destinations-nearby?lat=-6.1352&lon=106.8133&radius_m=1500',
        authLabel: 'X-API-Key',
        authClass: 'pill-amber',
        useApiKey: true,
        desc: 'Endpoint B2B untuk mencari pos wisata & UMKM terdekat di sekitar koordinat Kota Tua Jakarta (radius 1.500m).',
        curl: `curl -X GET "${{PROD_BASE}}/api/v1/public/destinations-nearby?lat=-6.1352&lon=106.8133&radius_m=1500" \\\\\n  -H "X-API-Key: ${{API_KEY}}"`
      }},
      {{
        id: 'measured',
        method: 'GET',
        path: '/api/v1/public/measured-trails?min_kcal=150&max_kcal=350',
        authLabel: 'X-API-Key',
        authClass: 'pill-amber',
        useApiKey: true,
        desc: 'Endpoint B2B khusus integrasi kesehatan/wellbeing untuk mengambil rute terukur (jarak, langkah, durasi, kalori).',
        curl: `curl -X GET "${{PROD_BASE}}/api/v1/public/measured-trails?min_kcal=150&max_kcal=350" \\\\\n  -H "X-API-Key: ${{API_KEY}}"`
      }},
      {{
        id: 'trails-jkt',
        method: 'GET',
        path: '/api/v1/trails?city=Jakarta',
        authLabel: 'JWT Bearer',
        authClass: 'pill-sky',
        useJwt: true,
        desc: 'Mengambil daftar rute budaya di DKI Jakarta. Jika Anda belum menekan Uji Live pada /auth/login, tester otomatis login dengan akun demo terlebih dahulu.',
        curl: `curl -X GET "${{PROD_BASE}}/api/v1/trails?city=Jakarta" \\\\\n  -H "Authorization: Bearer <TOKEN_JWT>"`
      }}
    ];

    function escapeHtml(str) {{
      return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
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
        alert('Gagal menyalin teks: ' + err);
      }}
    }}

    function updateJwtBadge() {{
      const pill = document.getElementById('jwt-status-pill');
      const txt = document.getElementById('jwt-status-text');
      if (cachedJwtToken) {{
        pill.classList.add('ready');
        txt.textContent = 'JWT Session: Aktif (Token tersimpan untuk uji endpoint Bearer)';
      }}
    }}

    async function ensureJwtToken() {{
      if (cachedJwtToken) return cachedJwtToken;
      const res = await fetch(window.location.origin + '/api/v1/auth/login', {{
        method: 'POST',
        headers: {{ 'Content-Type': 'application/json' }},
        body: JSON.stringify({{ email: 'demo@nusajalur.id', password: 'demo1234' }})
      }});
      const data = await res.json();
      if (res.ok && data.access_token) {{
        cachedJwtToken = data.access_token;
        updateJwtBadge();
        return cachedJwtToken;
      }}
      throw new Error('Gagal melakukan auto-login akun demo');
    }}

    async function runEndpoint(id) {{
      const ep = ENDPOINTS.find((item) => item.id === id);
      if (!ep) return;

      const btn = document.getElementById(`run-btn-${{id}}`);
      const panel = document.getElementById(`resp-panel-${{id}}`);
      const statusEl = document.getElementById(`resp-status-${{id}}`);
      const timeEl = document.getElementById(`resp-time-${{id}}`);
      const bodyEl = document.getElementById(`resp-body-${{id}}`);

      btn.disabled = true;
      btn.textContent = 'Running...';
      panel.classList.add('visible');
      statusEl.textContent = 'Memanggil server...';
      statusEl.className = '';
      timeEl.textContent = '';
      bodyEl.textContent = 'Loading...';

      const started = performance.now();
      try {{
        const headers = {{ 'Accept': 'application/json' }};
        const options = {{ method: ep.method, headers }};

        if (ep.useApiKey) {{
          headers['X-API-Key'] = API_KEY;
        }}
        if (ep.useJwt) {{
          const token = await ensureJwtToken();
          headers['Authorization'] = `Bearer ${{token}}`;
        }}
        if (ep.body) {{
          headers['Content-Type'] = 'application/json';
          options.body = JSON.stringify(ep.body);
        }}

        const response = await fetch(window.location.origin + ep.path, options);
        const elapsed = Math.round(performance.now() - started);
        const text = await response.text();
        let formatted = text;
        try {{
          const json = JSON.parse(text);
          if (ep.id === 'login' && response.ok && json.access_token) {{
            cachedJwtToken = json.access_token;
            updateJwtBadge();
          }}
          formatted = JSON.stringify(json, null, 2);
        }} catch (_) {{}}

        statusEl.textContent = `HTTP ${{response.status}} ${{response.statusText || ''}}`.trim();
        statusEl.className = response.ok ? 'status-ok' : 'status-err';
        timeEl.textContent = `${{elapsed}} ms`;
        bodyEl.textContent = formatted;
      }} catch (err) {{
        statusEl.textContent = 'Request Error';
        statusEl.className = 'status-err';
        bodyEl.textContent = String(err);
      }} finally {{
        btn.disabled = false;
        btn.textContent = '▶ Uji Live (Run)';
      }}
    }}

    function renderEndpoints() {{
      const container = document.getElementById('endpoints-list');
      container.innerHTML = ENDPOINTS.map((ep, idx) => `
        <div class="endpoint-item">
          <div class="endpoint-top">
            <div class="endpoint-meta">
              <span class="method ${{ep.method === 'POST' ? 'method-post' : 'method-get'}}">${{ep.method}}</span>
              <span class="endpoint-path">${{escapeHtml(ep.path)}}</span>
              <span class="pill ${{ep.authClass}}">${{ep.authLabel}}</span>
            </div>
            <div class="endpoint-actions">
              <button type="button" class="btn-secondary" id="copy-curl-${{ep.id}}">Copy cURL</button>
              <button type="button" class="btn-run" id="run-btn-${{ep.id}}" onclick="runEndpoint('${{ep.id}}')">▶ Uji Live (Run)</button>
            </div>
          </div>
          <p class="endpoint-desc">${{ep.desc}}</p>
          <pre class="code-block">${{escapeHtml(ep.curl)}}</pre>
          <div class="response-panel" id="resp-panel-${{ep.id}}">
            <div class="response-meta">
              <span id="resp-status-${{ep.id}}"></span>
              <span id="resp-time-${{ep.id}}"></span>
            </div>
            <pre class="code-block" id="resp-body-${{ep.id}}"></pre>
          </div>
        </div>
      `).join('');

      ENDPOINTS.forEach((ep) => {{
        const copyBtn = document.getElementById(`copy-curl-${{ep.id}}`);
        copyBtn.addEventListener('click', () => copyText(ep.curl, copyBtn, 'Copy cURL'));
      }});
    }}

    renderEndpoints();
  </script>
</body>
</html>
"""


@router.get("/api/portal", response_class=HTMLResponse, include_in_schema=False)
@router.get("/api", response_class=HTMLResponse, include_in_schema=False)
@router.get("/api/", response_class=HTMLResponse, include_in_schema=False)
def get_api_portal() -> HTMLResponse:
    """Serve interactive NusaJalur API documentation & B2B integration portal."""
    return HTMLResponse(content=render_portal_html())
