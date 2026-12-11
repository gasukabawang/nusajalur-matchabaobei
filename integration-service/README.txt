NusaJalur Integration Service (k01-matchabaobei)
================================================

Layanan integrasi terpisah yang berjalan DI LUAR STB, di Proxmox CT 101 (LXC "backupsherry").
Layanan ini menjadi Anti-Corruption Layer antara NusaJalur dan API kelompok lain:

  - Kel 1 (Bolang, bertigasamatitut.stei.fun): katalog tempat, radius 2,5 km dari rute,
    tempat indoor didahulukan bila peluang hujan >= 70%.
  - Kel 2 (SIGAP, coffee.stei.fun): apotek terdekat + stok P3K/obat umum, peringatan bahaya.
    Lewat /api/public/* dengan X-API-Key.
  - Kel 3 (KKB, ciciclaypot.stei.fun): event budaya (radius 2 km, from/to) dan cerita sekitar.
  - Open-Meteo: peluang hujan.

Core-service di STB memanggil layanan ini dengan header X-Internal-Key. Endpoint aplikasi mobile
TIDAK berubah; core meneruskan permintaan ke sini dan menyimpan hasilnya di cache (120 detik).


1. Kenapa di luar STB
---------------------
- STB HG680P hanya punya RAM 2 GB. Gateway + core + tunnel sudah memakai batas 384 MB / 1 CPU,
  jadi pemanggilan ke banyak partner (timeout, retry, cache) dipindah ke mesin lain.
- Ketentuan tugas: integrasi antar-kelompok dijalankan sebagai layanan terpisah, dan API key
  kelompok lain cukup disimpan di satu tempat (.env CT 101), tidak di STB dan tidak di aplikasi.
- Bila CT 101 mati, core tetap menjawab 200 dengan data cache atau label "tidak tersedia".


2. Endpoint
-----------
Semua endpoint kecuali /health wajib header X-Internal-Key. Kontrak lengkap: openapi.yaml
(atau http://<host>:8100/docs).

  GET /health                                   status layanan, key terpasang?, panggilan terakhir per partner
  GET /log?limit=50                             log panggilan ke partner (tanpa header/key)
  GET /v1/route-context?lat&lon&date&region     cuaca + event (Kel 3) + bahaya (Kel 2)
  GET /v1/cultural-context?lat&lon              event + cerita (Kel 3)
  GET /v1/health-support?lat&lon&region         apotek + stok (Kel 2) + bahaya (Kel 2)
  GET /v1/places?stops=lat,lon;lat,lon&date     tempat sekitar rute (Kel 1), indoor dulu saat hujan

Setiap bagian respons punya:
  status    live | cache | stale | offline | skipped
  cachedAt  waktu data terakhir berhasil diambil (ISO 8601), null bila belum pernah
  error     kode error terakhir (HTTP_401, TIMEOUT, NETWORK, BAD_JSON), null bila sukses
  items     daftar data (kosong bila offline; data TIDAK pernah dikarang)

Error layanan sendiri: {"error": {"code": "...", "message": "..."}}
  401 INVALID_INTERNAL_KEY   header X-Internal-Key tidak ada / salah
  503 INTERNAL_KEY_NOT_SET   INTERNAL_KEY belum diisi di .env
  422 VALIDATION_ERROR       parameter tidak valid


3. Ketahanan
------------
- Timeout 5 detik per panggilan (PARTNER_TIMEOUT_SECONDS).
- Retry 1x hanya untuk GET yang gagal karena timeout, jaringan, atau 5xx. 4xx tidak diulang
  (401 key salah, 403 key dicabut, 429 kuota habis: dicatat di /log).
- Cache respons terakhir yang sukses (TTL: cuaca 30 mnt, event 1 jam, cerita 24 jam,
  apotek & stok 10 mnt, bahaya 5 mnt, tempat 6 jam). Lewat TTL tapi partner gagal -> status "stale"
  dengan cachedAt lama. Tidak ada cache -> status "offline" dan daftar kosong.
- Cache juga disimpan ke disk (data/partner_cache.db di volume Docker "partner-cache"), jadi data
  terakhir tetap ada setelah container di-restart atau di-rebuild.
- Container: mem_limit 128m, cpus 0.5, restart unless-stopped, port host 8100
  (tidak bentrok dengan replika standby).


4. Menjalankan di CT 101
------------------------
Replika standby (backend/docker-compose.yml) dan tunnel yang di-stop TIDAK disentuh:
layanan ini memakai compose project sendiri (nusajalur-integration).

  cd ~/nusajalur-matchabaobei
  git pull origin main
  cd integration-service
  cp .env.example .env
  openssl rand -hex 32            # salin hasilnya ke INTERNAL_KEY
  nano .env                       # isi INTERNAL_KEY dan KEL2_API_KEY (+ KEL1/KEL3 bila diberi)
  chmod 600 .env
  sudo docker compose up -d --build
  sudo docker compose ps
  curl -s http://127.0.0.1:8100/health
  curl -s -H "X-Internal-Key: <INTERNAL_KEY>" "http://127.0.0.1:8100/v1/cultural-context?lat=-6.9175&lon=107.6094"

User tst tidak ada di grup docker, jadi perintah docker memakai sudo.

Update kode:
  cd ~/nusajalur-matchabaobei && git pull origin main
  cd integration-service && sudo docker compose up -d --build


5. Jalur akses STB -> CT 101
----------------------------
CT 101 tidak punya IP publik dan tidak ada subdomain kedua. Urutan pilihan:

(A) Tailscale (utama)
    Di CT 101:  sudo bash scripts/setup_tailscale.sh nusajalur-ct101
    Di STB:     sudo bash ~/nusajalur-matchabaobei/integration-service/scripts/setup_tailscale.sh nusajalur-stb
    Login keduanya ke tailnet yang SAMA. Skrip mencetak IP 100.x.y.z milik CT 101.
    Bila /dev/net/tun tidak ada di LXC, skrip memakai --tun=userspace-networking
    (koneksi masuk ke port 8100 tetap jalan). Untuk mode kernel, minta pemilik Proxmox
    menambahkan ke /etc/pve/lxc/101.conf lalu restart CT:
        lxc.cgroup2.devices.allow: c 10:200 rwm
        lxc.mount.entry: /dev/net/tun dev/net/tun none bind,create=file

(B) Cloudflare Quick Tunnel (cadangan)
    Di CT 101:  bash scripts/quick_tunnel.sh start      # mencetak https://xxxx.trycloudflare.com
    Tidak memakai token/tunnel STB. URL berubah setiap restart: jalankan ulang skrip
    stb_set_integration_url.sh di STB dengan URL baru. Hentikan: bash scripts/quick_tunnel.sh stop

(C) Nanti: tunnel bernama sendiri dengan hostname terpisah (butuh subdomain dari pengelola).


6. Mengaktifkan di STB (dan rollback)
-------------------------------------
Kode integrasi lama di core TIDAK dihapus; pilihannya lewat flag INTEGRATION_MODE.

  # backend/.env di STB
  INTEGRATION_MODE="remote"
  INTEGRATION_URL="http://100.x.y.z:8100"          # atau URL trycloudflare
  INTEGRATION_INTERNAL_KEY="<sama dengan INTERNAL_KEY di CT 101>"

Sekali saja di STB, sebelum mode remote: perbaiki MTU Docker <-> Tailscale (1500 vs 1280).
Tanpa ini, jawaban besar dari CT 101 (mis. /v1/places) tidak sampai ke container (ReadTimeout),
padahal /health dan curl dari host STB berhasil:
  sudo bash ~/nusajalur-matchabaobei/integration-service/scripts/stb_mss_clamp.sh

Cara cepat (mengisi .env, membuat ulang core-service saja, lalu cek /health dari container):
  bash ~/nusajalur-matchabaobei/integration-service/scripts/stb_set_integration_url.sh http://100.x.y.z:8100

Setelah mode remote teruji, kosongkan KEL1_API_KEY, KEL2_API_KEY, KEL3_API_KEY di .env STB
supaya key partner hanya ada di CT 101.

Rollback:
  bash ~/nusajalur-matchabaobei/integration-service/scripts/stb_set_integration_url.sh --local
(Mode lokal tetap jalan untuk Kel 1, Kel 3, dan Open-Meteo yang publik; Kel 2 akan "tidak tersedia"
selama key-nya tidak ada di STB.)


7. Bukti untuk penilaian
------------------------
  curl -s http://<host>:8100/health
  curl -s -H "X-Internal-Key: <KEY>" "http://<host>:8100/log?limit=20"
  sudo docker stats --no-stream matchabaobei-integration-service

Contoh /health (uji lokal 10 Des 2026, tanpa key partner):
  {"status":"ok","internal_key_configured":true,
   "partner_keys_configured":{"kel1":false,"kel2":false,"kel3":false},
   "last_call":{"kel1":{"status":200,"outcome":"ok"},"kel3":{"status":200,"outcome":"ok"},
                "open-meteo":{"status":200,"outcome":"ok"},"kel2":{"status":401,"outcome":"error"}}}


8. Pengujian
------------
  python -m venv .venv && . .venv/bin/activate
  pip install -r requirements-dev.txt
  python -m pytest -q                 # 17 test: key internal, retry, cache/stale/offline, cache disk, adapter
