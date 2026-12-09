# NusaJalur — Jelajahi Warisan Budaya Bandung Sambil Berjalan Kaki

> **Backend Microservice & Aplikasi Mobile untuk Wisata Jalan Kaki Budaya-Kebugaran**
> Tugas Besar Terintegrasi:
> - **II3160 Teknologi Sistem Terintegrasi (TST)**: microservice di Set-Top Box (STB) & integrasi lintas kelompok
> - **II3140 Pengembangan Aplikasi Web & Mobile (PWAM)**: aplikasi mobile React Native (Expo)
>
> Kelas K01 · Subdomain: `matchabaobei` · Base URL Publik: `https://matchabaobei.stei.fun/api/v1`
> Program Studi Sistem dan Teknologi Informasi · STEI · Institut Teknologi Bandung · 2026

---

## 📌 Pitch

> *"NusaJalur mengubah jalan kaki di Bandung jadi petualangan budaya: pilih rute yang dikurasi warga lokal, buka cerita sejarah dengan check-in GPS di tiap pos, dan dapatkan voucher dari UMKM di sepanjang jalan. Setiap tiket langsung menghidupi UMKM dan kurator lokal."*

Tiga pilar NusaJalur:
1. **Pariwisata & Budaya (Core):** rute jalan kaki bertema heritage, sejarah, arsitektur, kuliner, dan alam, disusun oleh kurator lokal lengkap dengan cerita yang hanya terbuka di lokasi.
2. **Ekonomi Lokal (Core):** 70% dari setiap tiket dialokasikan ke UMKM mitra di sepanjang rute melalui voucher; 15% untuk kurator.
3. **Kesehatan & Kebugaran (Supporting):** setiap rute terukur (jarak, langkah, kalori); data ini juga dibuka untuk kelompok kesehatan lewat API B2B.

---

## 📑 Daftar Isi

1. [Gambaran Proyek](#gambaran-proyek)
2. [Arsitektur Domain-Driven Design (DDD)](#arsitektur-domain-driven-design-ddd)
3. [Peran Pengguna: Penjelajah & Kurator](#peran-pengguna-penjelajah--kurator)
4. [Aturan Bisnis Utama](#aturan-bisnis-utama)
5. [Autentikasi & Keamanan](#autentikasi--keamanan)
6. [Arsitektur Container & Infrastruktur STB](#arsitektur-container--infrastruktur-stb)
7. [Struktur Direktori](#struktur-direktori)
8. [Prasyarat](#prasyarat)
9. [Cara Menjalankan (Lokal)](#cara-menjalankan-lokal)
10. [Deploy & Update di STB Armbian (Produksi)](#deploy--update-di-stb-armbian-produksi)
11. [Daftar Endpoint API](#daftar-endpoint-api)
12. [Contoh Request & Response (curl)](#contoh-request--response-curl)
13. [Integrasi dengan Kelompok Lain](#integrasi-dengan-kelompok-lain)
14. [Cara Mendapatkan API Key (B2B)](#cara-mendapatkan-api-key-b2b)
15. [Panduan Aplikasi Mobile (Expo)](#panduan-aplikasi-mobile-expo)
16. [Pengujian](#pengujian)
17. [Build APK Android](#build-apk-android)
18. [Kredensial Demo](#kredensial-demo)
19. [Daftar Rute Budaya Bandung](#daftar-rute-budaya-bandung)
20. [Checklist Deliverable](#checklist-deliverable)
21. [Lisensi](#lisensi)

---

## Gambaran Proyek

**NusaJalur** adalah platform wisata jalan kaki budaya dan kebugaran di **Kota Bandung**. Penjelajah membeli *Digital Trail Pass* untuk rute yang disusun kurator lokal, berjalan mandiri (*self-guided*) dari pos ke pos, lalu melakukan **check-in GPS** (geofencing) di setiap pos untuk membuka cerita sejarah dan **voucher UMKM** di sekitarnya. Hasil penjualan tiket dibagi secara transparan: **70% UMKM mitra, 15% kurator lokal, 15% platform**.

### Stack Teknologi

| Komponen | Teknologi |
|----------|-----------|
| Backend API | FastAPI (Python 3.11 di container, 3.13 untuk lokal) |
| Database | SQLite (WAL mode); kolom baru ditambahkan otomatis saat startup (`ensure_schema`) |
| Auth Mobile | JWT Bearer Token (password di-hash bcrypt) |
| Auth B2B Integrasi | `X-API-Key` (disimpan sebagai hash SHA-256) |
| Reverse Proxy (Host) | Nginx Host (Port 80) di STB HG680P |
| Reverse Proxy (Docker) | Nginx 1.28-alpine (`gateway`, Port 8090:80) |
| Tunnel | Cloudflare Tunnel (`cloudflared`) |
| Storage Docker | `/mnt/usb/docker` (data-root di USB eksternal) |
| Mobile App | Expo SDK 58 / React Native 0.88 (TypeScript, dwibahasa ID/EN) |
| Data eksternal | Open-Meteo (cuaca), API kelompok 1, 2, 3, foto Wikimedia Commons |
| Target Arsitektur | `linux/arm64` (STB HG680P 2GB RAM, Armbian) |

---

## Arsitektur Domain-Driven Design (DDD)

Sesuai dokumen DDD NusaJalur, **Core Subdomain** adalah **Trail Composer** serta **Proof-of-Visit & Pass Transaction**. Konteks lainnya mendukung kedua inti tersebut.

```mermaid
flowchart TD
    subgraph External [Sistem Eksternal]
        OM[Open-Meteo<br/>Cuaca]
        K1[Kelompok 1<br/>Katalog Tempat]
        K2[Kelompok 2<br/>Kesehatan & Bahaya]
        K3[Kelompok 3<br/>Event Budaya]
        WM[Wikimedia Commons<br/>Foto]
    end

    subgraph NusaJalur [Layanan NusaJalur]
        Akun[Akun & Identitas<br/>Generic]
        Composer[Trail Composer<br/>Core]
        Pass[Pass Transaction<br/>Core]
        Visit[Proof-of-Visit<br/>Core]
        Context[Konteks Rute<br/>Supporting · ACL]
        B2B[Layanan B2B<br/>Open Host Service]
    end

    OM -->|ACL| Context
    K1 -->|ACL| Context
    K2 -->|ACL| Context
    K3 -->|ACL| Context
    WM -->|relay| Context
    Akun -->|peran penjelajah / kurator| Composer
    Akun -->|peran| Pass
    Composer -->|Trail, Waypoint, harga dasar| Pass
    Context -->|risiko hujan, event, bahaya| Pass
    Pass -->|Pass aktif hari ini| Visit
    Visit -->|status COMPLETED, komisi| Composer
    Composer -->|rute terukur & pos| B2B
    B2B -.->|X-API-Key| Partner[Kelompok lain]
```

### 1. Trail Composer (Core)
- **Aggregate Root:** `Trail` (entitas `Waypoint` di dalamnya), dimiliki oleh `Curator`.
- **Invariants:**
  1. Rute memiliki **3–10 pos**, masing-masing dengan cerita, UMKM mitra, promo, dan voucher.
  2. Harga dasar rute **Rp15.000–25.000**.
  3. Koordinat pos harus berada di **Bandung Raya**; radius check-in **20–150 m**.
  4. Tema harus salah satu dari `heritage`, `kuliner`, `arsitektur`, `alam`, `sejarah`.
  5. Hanya akun kurator yang dapat menerbitkan rute (`NOT_A_CURATOR`) dan hanya pemiliknya yang dapat mengubahnya (`TRAIL_NOT_OWNED`).
  6. Status rute `ACTIVE` / `ARCHIVED`. Rute yang sudah terjual tidak bisa dihapus dan pos/koordinatnya terkunci, agar tiket & check-in yang sudah ada tetap sah.
- **Code:** [`curator_service.py`](backend/app/application/curator_service.py), [`trail_service.py`](backend/app/application/trail_service.py)

### 2. Pass Transaction (Core)
- **Aggregate Root:** `Pass`.
- **Invariants:**
  1. Harga = harga dasar + Rp5.000 × jumlah pos; −20% pada 05:00–08:30; dikali *multiplier* event bila peluang hujan < 70%.
  2. Alokasi **70% UMKM / 15% kurator / 15% platform**, dan jumlah ketiganya selalu sama dengan harga tiket.
  3. Tanggal kunjungan tidak boleh lampau; jam yang sudah lewat hari ini tidak bisa dipesan.
  4. Akun kurator tidak bisa membeli tiket.
  5. Status: `ACTIVE` → `COMPLETED` (semua pos dikunjungi) atau `EXPIRED` (lewat tanggal kunjungan).
- **Code:** [`pass_service.py`](backend/app/application/pass_service.py), [`pricing_service.py`](backend/app/application/pricing_service.py), [`utils.py`](backend/app/core/utils.py)

### 3. Proof-of-Visit (Core)
- **Entitas:** `Checkin` (bagian dari aggregate `Pass`).
- **Invariants:**
  1. Check-in valid bila jarak Haversine ke pos ≤ radius pos.
  2. Pass hanya bisa dipakai **pada tanggal kunjungan (WIB)**.
  3. Check-in idempoten: pos yang sama tidak dihitung dua kali.
  4. Cerita sejarah dan voucher UMKM baru terbuka setelah check-in valid.

### 4. Konteks Rute (Supporting · Anti-Corruption Layer)
- Menerjemahkan data Open-Meteo dan kelompok 1/2/3 ke model NusaJalur (`RainRiskInfo`, `EventDemandInfo`, bahaya, tempat sekitar).
- Panggilan dibatasi **timeout 4 detik**, hasilnya di-cache; bila gagal dipakai cache atau nilai cadangan, sehingga pembelian tiket tidak pernah terhenti karena partner.
- **Code:** [`integration_service.py`](backend/app/application/integration_service.py)

### 5. Akun & Identitas (Generic)
- **Aggregate Root:** `User` (opsional terhubung ke `Curator`).
- **Invariants:** email unik, password di-hash bcrypt, JWT untuk aplikasi; satu akun kurator terhubung ke tepat satu profil kurator.

### 6. Layanan B2B (Open Host Service)
- Endpoint `/public/*` dengan `X-API-Key` menyajikan pos & UMKM terdekat dan rute terukur untuk kelompok lain, dengan bahasa publik yang stabil (*Published Language*).

---

## Peran Pengguna: Penjelajah & Kurator

Aplikasi punya dua jenis akun dengan tampilan yang berbeda.

### 🚶 Penjelajah (wisatawan)
Tab: **Jelajah · Tiket · Profil**
- Mencari rute (tema, rute terdekat dari lokasi), melihat detail rute, cuaca, event budaya sekitar, info keamanan & apotek terdekat.
- Memilih tanggal & jam kunjungan, membeli pass, lalu check-in GPS di tiap pos.
- Tombol **Google Maps** untuk navigasi jalan kaki ke tiap pos atau seluruh rute.
- Riwayat tiket (Aktif / Selesai, termasuk label **Kedaluwarsa**) dan statistik langkah & kalori.

### 🎖️ Kurator lokal
Tab: **Beranda · Rute saya · Profil**
- **Beranda:** komisi bulan ini & total komisi (15%), jumlah rute, tiket terjual, penjelajah unik, check-in, rute terlaris, dan aktivitas terbaru (tiket terjual / check-in).
- **Rute saya:** daftar rute yang dikelola beserta performa per rute; tombol **Buat rute baru** (3–10 pos, cerita sejarah, UMKM mitra, promo), serta **Edit**, **Nonaktifkan/Aktifkan**, dan **Hapus** (khusus rute yang belum terjual) di tiap rute.
- **Profil:** profil publik (nama & bio yang tampil di detail rute, bisa diedit), penjelasan pembagian hasil 70/15/15, dan panduan kurator.
- Kurator **tidak bisa membeli tiket**; detail rute tampil dalam *mode pratinjau*.
- Daftar sebagai kurator langsung dari layar **Daftar** (pilih "Kurator lokal"), atau masuk cepat dengan tombol **Demo kurator**.

---

## Aturan Bisnis Utama

| Aturan | Keterangan |
|--------|------------|
| **Harga tiket** | `harga dasar rute (Rp15.000–25.000) + Rp5.000 × jumlah pos` |
| **Diskon off-peak** | −20% untuk jam kunjungan 05:00–08:30 |
| **Event demand** | Harga dikali *multiplier* event budaya terdekat (data Kel 3), kecuali peluang hujan ≥ 70% |
| **Reschedule gratis** | Ditandai bila peluang hujan ≥ 70% atau ada peringatan bahaya aktif (Kel 2) |
| **Pembagian hasil** | 70% UMKM · 15% kurator · 15% platform (dihitung per tiket) |
| **Masa berlaku pass** | Hanya pada tanggal kunjungan (WIB). Lewat tanggal → status `EXPIRED`; sebelum tanggal → `PASS_NOT_YET_VALID` |
| **Jadwal** | Tidak bisa memesan tanggal lampau atau jam yang sudah lewat hari ini (`VISIT_DATE_IN_PAST`, `VISIT_TIME_PASSED`) |
| **Check-in GPS** | Valid bila jarak Haversine ke pos ≤ radius pos (20–150 m) |
| **Akun kurator** | Tidak bisa membeli tiket (`CURATOR_CANNOT_BUY`) |
| **Kelola rute** | Rute belum terjual: bebas diedit & dihapus. Sudah terjual: teks, cerita, promo & harga tetap bisa diedit, tapi pos/koordinat terkunci dan rute hanya bisa **dinonaktifkan** (bukan dihapus) |
| **Rute nonaktif** | Hilang dari Jelajah & feed B2B, pembelian baru ditolak (`TRAIL_INACTIVE`); tiket yang sudah terjual tetap bisa dipakai check-in |

---

## Autentikasi & Keamanan

| Pengakses | Mekanisme | Keterangan |
|-----------|-----------|------------|
| Aplikasi mobile | `Authorization: Bearer <JWT>` | Didapat dari `/auth/login` atau `/auth/register`; password di-hash bcrypt |
| Kelompok lain (server-to-server) | `X-API-Key: <key>` | Key disimpan sebagai hash SHA-256; key salah → `403 INVALID_API_KEY` |
| Endpoint publik | Rate limit Nginx | 60 req/menit per IP asli (`CF-Connecting-IP`); 300 req/menit khusus `/media/` |

- Peran dibedakan lewat `curator_id` pada akun: kurator hanya bisa mengakses `/curator/*` dan tidak bisa membeli tiket.
- API key kelompok partner hanya ada di `.env` server, tidak pernah dikirim ke aplikasi.
- Hanya path `/api/*` yang diekspos ke internet lewat Cloudflare Tunnel.

---

## Arsitektur Container & Infrastruktur STB

Infrastruktur dioptimalkan untuk **STB Fiberhome HG680P (Quad-Core ARM Cortex-A53, RAM 2GB, Armbian Linux)**.

```
 Internet (Aplikasi Mobile / Integrasi B2B)
                      │
                      ▼ HTTPS (443)
       Cloudflare Edge (SSL, DDoS Protection)
                      │
                      ▼ Cloudflare Tunnel
 ┌────────────────────┼─────────────────────────────────────────────────────────┐
 │ STB HG680P Armbian ▼                                                         │
 │ ┌──────────────────────────────────────┐                                     │
 │ │ cloudflared                          │                                     │
 │ └──────────────────┬───────────────────┘                                     │
 │                    ▼ HTTP (80)                                               │
 │ ┌──────────────────────────────────────┐                                     │
 │ │ Nginx Host (meneruskan /api/*)       │                                     │
 │ └──────────────────┬───────────────────┘                                     │
 │                    ▼ HTTP (8090)                                             │
 │ ┌──────────────────┴───────────────────────────────────────────────────────┐ │
 │ │ Docker Engine (data-root: /mnt/usb/docker)                               │ │
 │ │  ┌──────────────────────────┐            ┌──────────────────────────────┐│ │
 │ │  │ gateway (nginx:1.28)     │───────────▶│ core-service (FastAPI)       ││ │
 │ │  │ 64M RAM · 0.25 CPU       │  HTTP:8000 │ 256M RAM · 0.5 CPU           ││ │
 │ │  │ - Rate limit 60 req/mnt  │            │ - 20 rute Bandung            ││ │
 │ │  │ - Media 300 req/mnt      │            │ - JWT & X-API-Key            ││ │
 │ │  │ - Real-IP CF-Connecting  │            │ - Geofencing Haversine       ││ │
 │ │  │ - JSON access log        │            │ - Relay foto Wikimedia       ││ │
 │ │  └──────────────────────────┘            └───────────────┬──────────────┘│ │
 │ └──────────────────────────────────────────────────────────┼───────────────┘ │
 │                                                            ▼                 │
 │                          SQLite (WAL) : backend/data/nusajalur.db            │
 └──────────────────────────────────────────────────────────────────────────────┘
```

1. **cloudflared:** meneruskan `https://matchabaobei.stei.fun/api/*` ke Nginx host.
2. **Nginx Host:** proxy dari port 80 ke container `gateway` di port 8090.
3. **gateway (Nginx 1.28-alpine):** CORS, rate limiting 60 req/menit per IP asli (`CF-Connecting-IP`), zona khusus 300 req/menit untuk `/api/v1/media/`, dan log JSON.
4. **core-service (FastAPI):** seluruh logika bisnis, SQLite WAL, integrasi API kelompok lain, dan relay foto.
5. **USB storage:** data-root Docker di `/mnt/usb/docker` agar eMMC STB awet.

### Relay foto Wikimedia
Wikimedia menolak *User-Agent* bawaan Android (`okhttp`), sehingga foto rute tidak tampil di Expo Go Android. Aplikasi Android mengambil foto lewat `GET /api/v1/media/wikimedia/{path}`. Backend mengambilnya dengan User-Agent yang sah, menyimpan cache di memori (±12 MB), dan mengirim `Cache-Control` 30 hari. iOS dan web tetap memuat langsung dari Wikimedia.

---

## Struktur Direktori

```
NusaJalur-matchabaobei/
├── backend/
│   ├── app/
│   │   ├── main.py                 # Inisialisasi FastAPI, router, ensure_schema()
│   │   ├── core/                   # Config, security, exceptions, utils (Haversine, harga, bagi hasil)
│   │   ├── domain/                 # Model ORM (User, Curator, Trail, Waypoint, Pass, Checkin, ApiKey) & schema DTO
│   │   ├── infrastructure/         # Database & repository
│   │   ├── application/            # Service: auth, trail, pricing, pass, curator, integrasi, public
│   │   └── api/v1/endpoints/       # health, auth, users, trails, passes, curator, media, public
│   ├── docker/
│   │   ├── core/Dockerfile         # Python 3.11-slim (ARM64 & AMD64)
│   │   └── gateway/nginx.conf      # Reverse proxy & rate limit
│   ├── scripts/
│   │   ├── seed.py                 # 20 rute, 3 kurator, akun demo & kurator, API key (aman dijalankan ulang)
│   │   ├── export_openapi.py       # Menulis openapi.yaml (root & backend)
│   │   └── test_api.py             # Pengujian endpoint
│   ├── data/                       # nusajalur.db
│   ├── requirements.txt
│   └── docker-compose.yml          # core-service, gateway, tunnel
├── mobile/
│   ├── src/
│   │   ├── screens/                # Welcome, Auth, Home, TrailDetail, Checkin, MyPasses, Profile,
│   │   │                           # Curator (Beranda), CuratorTrails, CuratorProfile, CuratorNewTrail
│   │   ├── components/             # UI kit, AccountSettings, EditProfileSheet, ServerSheet, dll.
│   │   ├── navigation/             # Tab penjelajah vs tab kurator
│   │   ├── context/                # AuthContext, LanguageContext
│   │   ├── hooks/                  # usePartnerData, useCuratorDashboard
│   │   ├── i18n/                   # Kamus ID/EN (termasuk pesan error backend)
│   │   ├── api/                    # API client & service
│   │   ├── utils/                  # format, image (relay Android), maps, pass, errors
│   │   └── theme/                  # Warna & aset foto rute
│   ├── App.js
│   └── app.json
├── openapi.yaml                    # Spesifikasi OpenAPI (hasil export_openapi.py)
├── .env.example
└── README.md
```

---

## Prasyarat

- **Python 3.11+**
- **Node.js 18+** & npm
- **Docker & Docker Compose** (`linux/arm64` atau `linux/amd64`)
- HP dengan aplikasi **Expo Go** (Android / iOS)

---

## Cara Menjalankan (Lokal)

### 1. Backend

```bash
git clone https://github.com/gasukabawang/nusajalur-matchabaobei.git
cd nusajalur-matchabaobei

pip install -r backend/requirements.txt
cp .env.example .env            # isi JWT_SECRET_KEY & API key kelompok partner

# Data awal: 20 rute, kurator, akun demo, API key
python backend/scripts/seed.py

python -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000 --reload
```

- API lokal: `http://localhost:8000/api/v1`
- Swagger UI: `http://localhost:8000/api/docs` · publik: `https://matchabaobei.stei.fun/api/docs`

### 2. Mobile (Expo Go)

```bash
cd mobile
npm install
npx expo start          # tambahkan --tunnel bila HP & laptop beda jaringan, -c untuk hapus cache
```
Scan QR Code di terminal dengan **Expo Go**.

---

## Deploy & Update di STB Armbian (Produksi)

> ⚠️ STB harus menjalankan branch **`main`**. Branch `integrasi` adalah branch kerja mobile dan digabung ke `main` lewat Pull Request.

### Update rutin (setelah ada perubahan di `main`)

```bash
cd ~/nusajalur-matchabaobei/backend
git checkout main
git pull origin main
docker compose up -d --build core-service
docker compose restart gateway                          # bila nginx.conf berubah
docker compose exec core-service python scripts/seed.py # bila data seed berubah
```

- Saat build, langkah `COPY app/ ./app/` **tidak boleh** `CACHED`; kalau masih `CACHED`, berarti kode belum ter-pull.
- `seed.py` aman dijalankan ulang: data yang sudah ada diperbarui (termasuk koordinat pos), bukan diduplikasi.
- Bila `git checkout main` gagal karena perubahan lokal (mis. `docker-compose.yml` khusus STB): `git stash` → `git checkout main` → `git pull` → `git stash pop`.

### Setup awal STB

**1. Docker di USB:**
```bash
sudo mkdir -p /mnt/usb/docker
sudo nano /etc/docker/daemon.json
```
```json
{
  "data-root": "/mnt/usb/docker",
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "3" }
}
```
```bash
sudo systemctl restart docker
```

**2. Jalankan container:**
```bash
cp .env.example .env && nano .env
docker compose up -d --build
docker compose exec core-service python scripts/seed.py
```

**3. Nginx host** (`/etc/nginx/sites-available/matchabaobei`):
```nginx
server {
    listen 80;
    server_name matchabaobei.stei.fun;

    location /api/ {
        proxy_pass http://127.0.0.1:8090/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header CF-Connecting-IP $http_cf_connecting_ip;
    }

    location / {
        return 404 "Hanya rute /api/* yang diekspos ke publik.";
    }
}
```

**4. Cloudflared:**
```bash
sudo systemctl enable cloudflared
sudo systemctl restart cloudflared
```

---

## Daftar Endpoint API

Semua endpoint berawalan `/api/v1`. Spesifikasi lengkap ada di [`openapi.yaml`](openapi.yaml) dan Swagger UI.

### 1. Publik

| Method | Endpoint | Deskripsi | Auth |
|--------|----------|-----------|------|
| `GET` | `/health` | Status server | — |
| `POST` | `/auth/register` | Daftar akun baru; `as_curator: true` sekaligus membuat profil kurator | — |
| `POST` | `/auth/login` | Login & terbitkan JWT | — |
| `GET` | `/media/wikimedia/{path}` | Relay foto Wikimedia Commons (untuk Android) | — |

### 2. Pengguna & Penjelajah (JWT)

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| `GET` | `/users/me` | Profil pengguna (termasuk `curator_id` bila akun kurator) |
| `PUT` | `/users/me` | Ubah nama / email |
| `PUT` | `/users/me/password` | Ganti kata sandi |
| `GET` | `/users/me/trips` | Riwayat tiket & total langkah / kalori |
| `GET` | `/trails` | Daftar rute (filter `city`, `theme`, `max_duration_min`, `lat`, `lon`) |
| `GET` | `/trails/{trail_id}` | Detail rute & pos |
| `GET` | `/trails/{trail_id}/pricing` | Harga dinamis (`visit_time`, `visit_date`) + risiko hujan & event |
| `GET` | `/trails/{trail_id}/cultural-context` | Konteks budaya & event terdekat (Kel 3) |
| `GET` | `/trails/{trail_id}/health-support` | Fasilitas kesehatan, apotek & peringatan bahaya (Kel 2) |
| `GET` | `/trails/{trail_id}/nearby-places` | Tempat wisata di sekitar rute (Kel 1) |
| `POST` | `/passes` | Beli Digital Trail Pass (ditolak untuk akun kurator) |
| `POST` | `/passes/{pass_id}/checkins` | Check-in GPS di pos, membuka cerita & voucher |

### 3. Kurator (JWT akun kurator)

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| `GET` | `/curator/me` | Dasbor: rute kelolaan, tiket terjual, penjelajah, check-in, komisi total & bulan ini, aktivitas terbaru |
| `PATCH` | `/curator/me` | Ubah nama tampilan & bio kurator |
| `POST` | `/curator/trails` | Terbitkan rute baru (3–10 pos, harga dasar Rp15.000–25.000, koordinat dalam Bandung Raya) |
| `GET` | `/curator/trails/{trail_id}` | Data lengkap rute milik kurator untuk form edit (termasuk cerita & detail kupon) |
| `PUT` | `/curator/trails/{trail_id}` | Edit rute; bila tiket sudah terjual, jumlah pos/koordinat/radius terkunci (`409 TRAIL_STOPS_LOCKED`) |
| `PATCH` | `/curator/trails/{trail_id}/status` | `ARCHIVED` (nonaktifkan) atau `ACTIVE` (aktifkan lagi) |
| `DELETE` | `/curator/trails/{trail_id}` | Hapus permanen rute yang belum terjual; yang sudah terjual → `409 TRAIL_HAS_PASSES` |

Akun non-kurator mendapat `403 NOT_A_CURATOR`; rute milik kurator lain → `403 TRAIL_NOT_OWNED`.

### 4. Integrasi B2B (`X-API-Key`)

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| `GET` | `/public/destinations-nearby` | Pos wisata & UMKM terdekat (`lat`, `lon`, `radius_m`) |
| `GET` | `/public/measured-trails` | Rute terukur untuk kelompok kesehatan (`min_kcal`, `max_kcal`) |

### Format error

Semua error memakai format yang sama; aplikasi mobile menerjemahkan `code` ke bahasa yang dipilih pengguna.
```json
{ "error": { "code": "PASS_EXPIRED", "message": "..." } }
```

---

## Contoh Request & Response (curl)

### 1. Login akun demo
```bash
curl -X POST https://matchabaobei.stei.fun/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "demo@nusajalur.id", "password": "demo1234"}'
```
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "user": {
    "id": "usr-demo-nusajalur-2026",
    "email": "demo@nusajalur.id",
    "full_name": "Penjelajah Bandung (Demo Akun)",
    "curator_id": null
  }
}
```

### 2. Daftar sebagai kurator
```bash
curl -X POST https://matchabaobei.stei.fun/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email": "kurator.baru@mail.com", "password": "rahasia123", "full_name": "Teh Sari", "as_curator": true}'
```
Respons sama seperti login, dengan `user.curator_id` terisi.

### 3. Harga dinamis (off-peak pagi)
```bash
curl "https://matchabaobei.stei.fun/api/v1/trails/trail-braga-heritage/pricing?visit_time=07:00" \
  -H "Authorization: Bearer <TOKEN_JWT>"
```
```json
{
  "trail_id": "trail-braga-heritage",
  "num_waypoints": 4,
  "base_trail_price_idr": 25000,
  "waypoint_subtotal_idr": 20000,
  "subtotal_idr": 45000,
  "is_off_peak": true,
  "discount_percentage": 20,
  "discount_amount_idr": 9000,
  "final_price_idr": 36000,
  "pricing_rule": "Off-peak morning (05:00 - 08:30) discount 20%",
  "rain_risk": { "probability": 98, "level": "high", "source": "live" },
  "event_demand": { "event_name": "Pasar Kuliner Sunda Cihapit", "multiplier": 1.1, "source": "live" },
  "hazard_active": false,
  "reschedule_free": true
}
```
*(Nilai cuaca & event berasal dari data live dan berubah setiap hari.)*

### 4. Beli pass
```bash
curl -X POST https://matchabaobei.stei.fun/api/v1/passes \
  -H "Authorization: Bearer <TOKEN_JWT>" \
  -H "Content-Type: application/json" \
  -d '{"trail_id": "trail-braga-heritage", "visit_date": "2026-12-10", "visit_time": "07:00"}'
```
```json
{
  "id": "289d2fb5-4b34-4d2f-9166-d241d87f3990",
  "trail_id": "trail-braga-heritage",
  "visit_date": "2026-12-10T00:00:00",
  "status": "ACTIVE",
  "total_price_idr": 36000,
  "allocation": {
    "total_price_idr": 36000,
    "umkm_allocation_idr": 25200,
    "curator_allocation_idr": 5400,
    "platform_fee_idr": 5400
  },
  "total_waypoints": 4,
  "checked_in_count": 0,
  "waypoints_progress": [ { "waypoint_id": "wp-braga-01", "waypoint_name": "Gedung Merdeka & Museum KAA", "is_checked_in": false } ]
}
```

### 5. Check-in GPS (pada tanggal kunjungan)
```bash
curl -X POST https://matchabaobei.stei.fun/api/v1/passes/<PASS_ID>/checkins \
  -H "Authorization: Bearer <TOKEN_JWT>" \
  -H "Content-Type: application/json" \
  -d '{"waypoint_id": "wp-braga-01", "user_lat": -6.921132, "user_lon": 107.609653}'
```
Respons berisi `distance_m`, `radius_m`, `is_valid`, `story_text`, `umkm_name`, `voucher_code`, dan `voucher_desc`. Bila di luar radius → `CHECKIN_OUT_OF_RANGE`; bila pass lewat tanggal → `PASS_EXPIRED`.

### 6. Dasbor kurator
```bash
curl https://matchabaobei.stei.fun/api/v1/curator/me -H "Authorization: Bearer <TOKEN_JWT_KURATOR>"
```
```json
{
  "curator": { "id": "cur-ridwan-heritage", "name": "Kang Ridwan Budaya", "badge": "Kurator Utama Bandung Heritage", "bio": "..." },
  "trails_count": 8,
  "passes_sold": 2,
  "walkers": 1,
  "completed": 0,
  "checkins": 0,
  "commission_idr": 12150,
  "commission_month_idr": 12150,
  "trails": [ { "id": "trail-pusdai-cihaurgeulis", "passes_sold": 1, "completed": 0, "checkins": 0, "commission_idr": 6750 } ],
  "recent_activity": [ { "kind": "SALE", "trail_title": "Jelajah Kolonial & Art Deco Braga - Asia Afrika", "amount_idr": 5400 } ]
}
```

### 7. B2B: destinasi terdekat
```bash
curl "https://matchabaobei.stei.fun/api/v1/public/destinations-nearby?lat=-6.921132&lon=107.609653&radius_m=1500" \
  -H "X-API-Key: nj_live_matchabaobei_tst2026_secret_key"
```

### 8. B2B: rute terukur untuk kebugaran
```bash
curl "https://matchabaobei.stei.fun/api/v1/public/measured-trails?min_kcal=150&max_kcal=260" \
  -H "X-API-Key: nj_live_matchabaobei_tst2026_secret_key"
```

---

## Integrasi dengan Kelompok Lain

Backend memanggil API kelompok lain dari sisi server. API key disimpan di `.env` dan tidak pernah dikirim ke aplikasi. Hasil panggilan di-cache; bila layanan partner tidak bisa dihubungi, backend memakai cache atau nilai cadangan (`source: "cache"` / `"fallback"`). Bila backend sendiri gagal memuat data partner, aplikasi mengambil langsung endpoint publik Kel 1 dan Kel 3 (tanpa API key) sebagai cadangan terakhir.

| Sumber | Base URL | Dipakai untuk | Variabel `.env` |
|--------|----------|---------------|-----------------|
| Kelompok 1 | `https://bertigasamatitut.stei.fun` | Tempat wisata di sekitar rute | `KEL1_API_KEY` |
| Kelompok 2 | `https://coffee.stei.fun` | Fasilitas kesehatan, apotek, peringatan bahaya | `KEL2_API_KEY` |
| Kelompok 3 | `https://ciciclaypot.stei.fun` | Event budaya & multiplier permintaan | `KEL3_API_KEY` |
| Open-Meteo | `https://api.open-meteo.com` | Prakiraan peluang hujan | — |

Kelompok lain mengakses NusaJalur lewat endpoint `/public/*` dengan `X-API-Key`.

---

## Cara Mendapatkan API Key (B2B)

API key untuk integrasi server-to-server antar kelompok.

- **Header:** `X-API-Key: <API_KEY>`
- **API key pengujian:**
  ```
  nj_live_matchabaobei_tst2026_secret_key
  ```
- Hash SHA-256 yang tersimpan di database:
  ```
  cda4bf67fc84886d15572c76508d74ad5feffb6f56bfc2966bb837fa55375b19
  ```

---

## Panduan Aplikasi Mobile (Expo)

```bash
cd mobile
npm install
npx expo start            # atau: npx expo start --tunnel  (HP & laptop beda jaringan)
```
- **Android:** buka Expo Go → *Scan QR code*.
- **iOS:** buka Kamera → arahkan ke QR code → buka di Expo Go.

### Navigasi (Stack + Bottom Tab)
- **Stack sebelum login:** Welcome → Auth (Masuk / Daftar).
- **Tab penjelajah:** Jelajah · Tiket · Profil.
- **Tab kurator:** Beranda · Rute saya · Profil.
- **Stack setelah login:** TrailDetail, Checkin, CuratorNewTrail.

### Layar aplikasi
1. **Welcome & Auth:** validasi form (kolom wajib di aplikasi; email valid & password ≥ 6 karakter dicek server, pesannya diterjemahkan), pilihan peran *Penjelajah / Kurator lokal*, tombol login cepat **Demo pengguna** dan **Demo kurator**, serta pemilih bahasa & server.
2. **Jelajah (Home):** pencarian rute, filter tema, kartu "Rute di dekatmu" berbasis lokasi, daftar rute dengan foto.
3. **Detail rute:** fakta rute (jarak, durasi, kalori, langkah), cuaca hari kunjungan, urutan pos beserta jarak antar-pos, info kurator, voucher UMKM, tab *Sekitar* (tempat & event, Kel 1/3) dan *Keamanan* (apotek & bahaya, Kel 2), tombol Google Maps, serta sheet pemesanan dengan pilihan tanggal & jam.
4. **Check-in:** daftar pos, verifikasi GPS, cerita & voucher yang terbuka, navigasi ke pos berikutnya; pass di luar tanggal kunjungan diberi keterangan dan tombol check-in disembunyikan.
5. **Tiket saya:** tab Aktif / Selesai; pass kedaluwarsa masuk tab Selesai dengan label *Kedaluwarsa*.
6. **Profil penjelajah:** total langkah & kalori, jumlah tiket & rute selesai, edit profil & password, bahasa, server.
7. **Beranda kurator:** komisi bulan ini & total, statistik, rute terlaris, aktivitas terbaru.
8. **Rute saya:** performa tiap rute, status Aktif/Nonaktif, tombol Edit, Nonaktifkan/Aktifkan, Hapus, dan rute baru.
9. **Buat / edit rute:** form rute & 3–10 pos, tombol "Pakai lokasiku", isi data demo, pratinjau pembagian hasil tiket; saat edit rute yang sudah terjual, pos & koordinat terkunci.
10. **Profil kurator:** profil publik & bio, cara pembayaran 70/15/15, panduan kurator.

### Pengaturan
- **Bahasa:** ID/EN, termasuk pesan error dari server.
- **Server backend:** Profil → Server.
  - **Produksi (default):** `https://matchabaobei.stei.fun/api/v1`
  - **Lokal:** `http://localhost:8000/api/v1`
  - **LAN / custom:** alamat IP laptop, mis. `http://192.168.x.x:8000/api/v1`
- Tombol bulat bergambar gerigi yang melayang di layar adalah alat developer **Expo Go**, bukan bagian dari aplikasi.

---

## Pengujian

Skrip [`backend/scripts/test_api.py`](backend/scripts/test_api.py) menguji endpoint dan invariant domain dari ujung ke ujung. Jalankan pada **database sementara** karena tes membuat akun, tiket, dan rute:

```bash
cd backend
export DATABASE_URL=sqlite:///./data/test.db      # PowerShell: $env:DATABASE_URL="sqlite:///./data/test.db"
python scripts/seed.py
python scripts/test_api.py
```

**Hasil terakhir: 34/34 lulus.**

| ID | Konteks | Yang diuji | Hasil yang diharapkan |
|----|---------|------------|-----------------------|
| T01–T04 | Akun | Health, login penjelajah & kurator demo, daftar `as_curator` | 200/201, `curator_id` sesuai peran |
| T05–T07 | Trail Composer | Katalog 20 rute, urutan terdekat (Haversine), detail pos | Braga terdekat dari Asia Afrika |
| T08–T09 | Pass Transaction | Rumus harga & diskon off-peak | subtotal = dasar + Rp5.000 × pos; −20% hanya 05:00–08:30 |
| T10 | Pass Transaction | Bagi hasil | 70/15/15 dan jumlahnya = harga tiket |
| T11 | Pass Transaction | Tanggal lampau | `VISIT_DATE_IN_PAST` |
| T12 | Pass Transaction | Kurator membeli | `403 CURATOR_CANNOT_BUY` |
| T13–T14 | Proof-of-Visit | Check-in jauh vs tepat di pos | `CHECKIN_OUT_OF_RANGE` vs cerita & voucher terbuka |
| T15–T17 | Proof-of-Visit | Pass besok, pass kemarin, riwayat | `PASS_NOT_YET_VALID`, `PASS_EXPIRED`, status `EXPIRED` |
| T18–T19 | Trail Composer | Dasbor kurator; akses oleh penjelajah | Komisi & aktivitas terisi; `NOT_A_CURATOR` |
| T20–T24 | Trail Composer | Terbitkan rute, rute tampil, validasi harga & jumlah pos, edit bio | `trail-c-…` dibuat; 422 untuk data tidak valid |
| T25–T27 | Trail Composer | Edit rute belum terjual, rute kurator lain, edit setelah terjual | Pos bertambah; `TRAIL_NOT_OWNED`; `TRAIL_STOPS_LOCKED` tapi teks & harga bisa diubah |
| T28–T31 | Trail Composer | Hapus rute terjual, nonaktifkan, aktifkan lagi, hapus rute belum terjual | `TRAIL_HAS_PASSES`; hilang dari katalog & `TRAIL_INACTIVE`; kembali; 204 |
| T32–T33 | Layanan B2B | `destinations-nearby`, `measured-trails` dengan `X-API-Key` | 200 dengan data |
| T34 | Semua | Format error 401/403/404/422 | `{"error": {"code", "message"}}` |

Selain itu, kontrak API dapat dicoba langsung lewat **Swagger UI** (`/api/docs`) dan [`openapi.yaml`](openapi.yaml) bisa di-*import* ke Postman (*Import → File → openapi.yaml*).

---

## Build APK Android

Konfigurasi build ada di [`mobile/eas.json`](mobile/eas.json): profil `preview` menghasilkan file **APK**, `production` menghasilkan AAB untuk Play Store.

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

Unduh APK dari link yang muncul di terminal (atau dashboard expo.dev). APK otomatis terhubung ke server produksi `https://matchabaobei.stei.fun/api/v1`.

---

## Kredensial Demo

| Komponen | Nilai |
|----------|-------|
| **Base URL API Produksi** | `https://matchabaobei.stei.fun/api/v1` |
| **Akun Penjelajah Demo** | `demo@nusajalur.id` / `demo1234` |
| **Akun Kurator Demo** | `kurator@nusajalur.id` / `kurator1234` (Kang Ridwan Budaya, 8 rute) |
| **B2B Test API Key** | `nj_live_matchabaobei_tst2026_secret_key` |
| **Portal Integrasi & Swagger UI** | `https://matchabaobei.stei.fun/api/docs` |
| **OpenAPI JSON** | `https://matchabaobei.stei.fun/api/openapi.json` |

Akun demo dibuat oleh `scripts/seed.py`. Jika login demo gagal di server, jalankan ulang seed.

---

## Daftar Rute Budaya Bandung

Tersedia **20 rute** jalan kaki di Bandung yang dikelola 3 kurator: **Kang Ridwan Budaya** (heritage & sejarah), **Teh Annisa Jelajah** (alam & kebugaran), dan **Abah Dadang Priangan** (kuliner). Harga tiket = harga dasar + Rp5.000 × jumlah pos, sebelum diskon off-peak.

| # | Rute (`id`) | Tema | Jarak · Durasi | Kalori | Pos | Harga tiket |
|---|-------------|------|----------------|--------|-----|-------------|
| 1 | Jelajah Kolonial & Art Deco Braga - Asia Afrika (`trail-braga-heritage`) | Heritage | 2,4 km · 45 mnt | 160 | 4 | Rp45.000 |
| 2 | Rute Legenda Rasa & Pasar Warisan Cihapit (`trail-cihapit-kuliner`) | Kuliner | 1,8 km · 35 mnt | 130 | 3 | Rp35.000 |
| 3 | Jejak Bandung Lautan Api & Balai Kota (`trail-perjuangan-bla`) | Sejarah | 3,1 km · 55 mnt | 210 | 3 | Rp40.000 |
| 4 | Harmoni Sains & Arsitektur Tropis ITB - Sabuga (`trail-arsitektur-ganeca`) | Arsitektur | 2,8 km · 50 mnt | 190 | 3 | Rp40.000 |
| 5 | Jalur Hijau Hutan Lindung & Goa Sejarah Dago Pakar (`trail-dago-tahura`) | Alam | 4,5 km · 80 mnt | 320 | 3 | Rp40.000 |
| 6 | Nostalgia Pecinan Kuno & Eksotisme Malam Cibadak (`trail-pecinan-cibadak`) | Heritage | 2,2 km · 40 mnt | 150 | 3 | Rp35.000 |
| 7 | Pesona Gedung Sate & Lapangan Gasibu (`trail-gasibu-gedungsate`) | Arsitektur | 1,0 km · 30 mnt | 65 | 4 | Rp35.000 |
| 8 | Museum Geologi & Taman Tematik Cilaki (`trail-taman-cilaki`) | Alam | 1,5 km · 40 mnt | 100 | 4 | Rp40.000 |
| 9 | Jejak Pledoi Indonesia Menggugat (`trail-indonesia-menggugat`) | Sejarah | 0,9 km · 25 mnt | 60 | 3 | Rp30.000 |
| 10 | Alun-Alun, Masjid Raya & Pendopo Kota (`trail-alun-alun-religi`) | Heritage | 1,2 km · 30 mnt | 80 | 3 | Rp30.000 |
| 11 | Jeans, Jajanan & Teras Cihampelas (`trail-cihampelas`) | Kuliner | 1,4 km · 40 mnt | 90 | 4 | Rp35.000 |
| 12 | Kabut Pagi Lembang & Observatorium Bosscha (`trail-lembang-bosscha`) | Alam | 3,8 km · 75 mnt | 250 | 4 | Rp45.000 |
| 13 | Lembah Cikapundung: Taman Budaya hingga Curug Dago (`trail-dago-cikapundung`) | Alam | 0,9 km · 25 mnt | 60 | 3 | Rp30.000 |
| 14 | Rel Kereta & Niaga Lama: Andir – Stasiun Bandung (`trail-stasiun-andir`) | Heritage | 2,3 km · 50 mnt | 150 | 3 | Rp35.000 |
| 15 | Hijau Kota: Taman Lalu Lintas hingga Saparua (`trail-taman-saparua`) | Alam | 2,4 km · 55 mnt | 160 | 4 | Rp40.000 |
| 16 | Akulturasi Rasa: Lautze, Veteran & Kosambi (`trail-lautze-kosambi`) | Kuliner | 1,5 km · 35 mnt | 100 | 3 | Rp35.000 |
| 17 | Art Deco di Bukit: Villa Isola & Bumi Sangkuriang (`trail-setiabudi-isola`) | Arsitektur | 2,6 km · 55 mnt | 170 | 3 | Rp40.000 |
| 18 | Hutan Kota & Tepian Cikapundung (`trail-baksil-cikapundung`) | Alam | 1,7 km · 45 mnt | 110 | 4 | Rp40.000 |
| 19 | Monumen Perjuangan, Pusdai & Kuliner Cihaurgeulis (`trail-pusdai-cihaurgeulis`) | Sejarah | 3,0 km · 65 mnt | 200 | 4 | Rp45.000 |
| 20 | Stasiun Kiaracondong & Taman Kiara Artha (`trail-kiaracondong`) | Alam | 1,8 km · 40 mnt | 120 | 3 | Rp35.000 |

Rute yang diterbitkan kurator lewat aplikasi langsung muncul di tab Jelajah dengan id berawalan `trail-c-`.

---

## Lisensi

Proyek ini dikembangkan untuk pemenuhan Tugas 2 Mata Kuliah II3160 Teknologi Sistem Terintegrasi (TST) Semester Genap 2025/2026.
Hak Cipta © 2026 **Tim matchabaobei (Kelas K01)** — Sekolah Teknik Elektro dan Informatika, Institut Teknologi Bandung.
