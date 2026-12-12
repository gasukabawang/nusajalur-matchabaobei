<p align="center"><img src="docs/assets/logo.png" alt="Logo NusaJalur" width="150"></p>

# NusaJalur — Jelajahi Warisan Budaya Bandung Sambil Berjalan Kaki

> **Microservice di STB & Aplikasi Mobile untuk Wisata Jalan Kaki Budaya-Kebugaran**
>
> Tugas Besar Terintegrasi **II3160 Teknologi Sistem Terintegrasi (TST)** × **II3140 Pengembangan Aplikasi Web & Mobile (PWAM)**
> Program Studi Sistem dan Teknologi Informasi · STEI · Institut Teknologi Bandung · 2026

| | |
|---|---|
| **Kelompok** | `k01-matchabaobei` · Kelas K01 |
| **Base URL API** | `https://matchabaobei.stei.fun/api/v1` |
| **Swagger UI** | `https://matchabaobei.stei.fun/api/docs` |
| **OpenAPI** | [`openapi.yaml`](openapi.yaml) · `https://matchabaobei.stei.fun/api/openapi.json` |
| **Integration-service** | Proxmox CT 101 · [`integration-service/`](integration-service/README.txt) · kontrak [`integration-service/openapi.yaml`](integration-service/openapi.yaml) · `/docs` via Tailscale |
| **Repositori** | `https://github.com/gasukabawang/nusajalur-matchabaobei` |

### Anggota

| Nama | NIM | Peran | Tanggung jawab utama |
|------|-----|-------|----------------------|
| **Sherry Eunike** | 18224075 | **A · Backend & Bisnis** | Makalah DDD, microservice FastAPI + Docker di STB, gateway & keamanan, kontrak API & API key, integrasi dengan kelompok lain, dokumentasi API |
| **Salma Az Zahra** | 18224015 | **B · Mobile Developer** | Aplikasi React Native (Expo): layar & navigasi, ApiService, penanganan kondisi gagal, unit test Jest, APK release |

---

## 📌 Ringkasan

> *"NusaJalur mengubah jalan kaki di Bandung jadi petualangan budaya: pilih rute yang dikurasi warga lokal, buka cerita sejarah dengan check-in GPS di tiap pos, dan dapatkan voucher dari UMKM di sepanjang jalan."*

Tiga pilar NusaJalur:
1. **Pariwisata & Budaya (Core):** rute jalan kaki bertema heritage, sejarah, arsitektur, kuliner, dan alam, disusun kurator lokal, dengan cerita yang hanya terbuka di lokasi.
2. **Ekonomi Lokal (Core):** model bisnis dirancang agar 70% dari setiap tiket mengalir ke UMKM mitra di sepanjang rute lewat voucher, dan 15% ke kurator.
3. **Kesehatan & Kebugaran (Supporting):** setiap rute terukur (jarak, langkah, kalori); data ini dibuka untuk kelompok kesehatan lewat API B2B.

> ℹ️ **Catatan data demo.** Nama UMKM dan kode voucher pada data awal (`seed.py`) adalah **simulasi** untuk keperluan tugas. Nama usaha dipakai sebagai contoh calon mitra di sekitar tiap pos; **belum ada kerja sama resmi** dengan usaha tersebut, dan voucher tidak dapat ditukarkan. Pembagian 70/15/15 dihitung dan dicatat per tiket untuk menunjukkan alur bagi hasil.

---

## 📑 Daftar Isi

1. [Kebutuhan Sistem](#1-kebutuhan-sistem)
2. [Arsitektur Domain-Driven Design (DDD)](#2-arsitektur-domain-driven-design-ddd)
3. [Peran Pengguna & Aturan Bisnis](#3-peran-pengguna--aturan-bisnis)
4. [Arsitektur Sistem & Infrastruktur STB](#4-arsitektur-sistem--infrastruktur-stb)
5. [Pemilihan Teknologi](#5-pemilihan-teknologi)
6. [Autentikasi & Keamanan](#6-autentikasi--keamanan)
7. [Integrasi dengan Kelompok Lain](#7-integrasi-dengan-kelompok-lain)
8. [Analisis Skenario Gangguan](#8-analisis-skenario-gangguan)
9. [Daftar Endpoint API](#9-daftar-endpoint-api)
10. [Contoh Request & Response](#10-contoh-request--response)
11. [API Key untuk Kelompok Lain](#11-api-key-untuk-kelompok-lain)
12. [Aplikasi Mobile](#12-aplikasi-mobile)
13. [Pengujian](#13-pengujian)
14. [Struktur Direktori](#14-struktur-direktori)
15. [Cara Menjalankan (Lokal)](#15-cara-menjalankan-lokal)
16. [Deploy & Update di STB](#16-deploy--update-di-stb)
17. [Build APK Android](#17-build-apk-android)
18. [Kredensial Demo](#18-kredensial-demo)
19. [Daftar Rute Budaya Bandung](#19-daftar-rute-budaya-bandung)

---

## 1. Kebutuhan Sistem

### 1.1 Tujuan

1. Memudahkan wisatawan menjelajahi warisan budaya Bandung **secara mandiri** dengan berjalan kaki, tanpa pemandu.
2. Memberi **kurator lokal** (warga, pegiat sejarah) wadah untuk menerbitkan rute dan memperoleh komisi.
3. Menjadikan wisata jalan kaki **aman dan terukur**: memperhitungkan cuaca, event, bahaya, dan fasilitas kesehatan dari sistem lain, serta mencatat jarak, langkah, dan kalori.
4. Membuka data rute terukur untuk **kelompok lain** (mis. layanan kesehatan) lewat API B2B.

### 1.2 Aktor

| Aktor | Kebutuhan |
|-------|-----------|
| **Penjelajah** (wisatawan lokal/domestik, 18–35 tahun, terbiasa dengan aplikasi) | Menemukan rute, tahu harga dan kondisi (cuaca, event, bahaya) sebelum berangkat, membeli tiket, check-in di pos, membuka cerita |
| **Kurator lokal** | Menerbitkan dan mengelola rute, memantau penjualan dan komisi |
| **Kelompok lain (sistem)** | Mengambil data pos dan rute terukur lewat `X-API-Key` |
| **Sistem eksternal** | Kel 1 (katalog tempat), Kel 2 (kesehatan & bahaya), Kel 3 (event & cerita budaya), Open-Meteo (cuaca) |

### 1.3 Use case terintegrasi

> Penjelajah membuka detail rute Braga → backend NusaJalur mengambil **prakiraan hujan (Open-Meteo)**, **event budaya terdekat (Kel 3)**, dan **peringatan bahaya (Kel 2)** untuk menghitung harga dinamis dan menentukan apakah jadwal boleh diganti gratis → aplikasi menampilkan **tempat menarik di sekitar rute (Kel 1)** dan **apotek terdekat (Kel 2)** → penjelajah membeli tiket → pada hari kunjungan ia check-in GPS di tiap pos untuk membuka cerita sejarah → kelompok kesehatan menarik **rute terukur** NusaJalur lewat API B2B untuk program kebugarannya.

### 1.4 User story

| ID | User story | Kriteria penerimaan | Layar / endpoint |
|----|-----------|----------------------|------------------|
| US-01 | Sebagai **penjelajah**, saya ingin mendaftar dan masuk agar tiket saya tersimpan di akun. | Email valid & unik, password ≥ 6 karakter; token tersimpan aman; sesi kedaluwarsa mengembalikan ke layar masuk dengan pesan. | Auth · `POST /auth/register`, `/auth/login` |
| US-02 | Sebagai **penjelajah**, saya ingin mencari rute berdasarkan tema dan lokasi agar menemukan rute yang dekat. | Filter tema berfungsi; rute terdekat diurutkan dengan Haversine dari lokasi GPS. | Jelajah · `GET /trails` |
| US-03 | Sebagai **penjelajah**, saya ingin melihat harga final, cuaca, dan event sebelum membeli. | Harga = dasar + Rp5.000 × pos; −20% pukul 05:00–08:30; multiplier event bila hujan < 70%; ditampilkan sumber data. | Detail rute · `GET /trails/{id}/pricing` |
| US-04 | Sebagai **penjelajah**, saya ingin tahu apotek dan peringatan bahaya di sekitar rute agar merasa aman. | Tab Keamanan menampilkan data Kel 2; bila Kel 2 mati muncul pesan, bukan crash. | Detail rute › Keamanan · `GET /trails/{id}/health-support` |
| US-05 | Sebagai **penjelajah**, saya ingin membeli tiket untuk tanggal dan jam tertentu. | Tanggal lampau / jam lewat ditolak; akun kurator ditolak; alokasi 70/15/15 tercatat. | Sheet pemesanan · `POST /passes` |
| US-06 | Sebagai **penjelajah**, saya ingin check-in di pos untuk membuka cerita dan voucher. | Valid bila jarak ≤ radius pos dan pada tanggal kunjungan; check-in idempoten. | Check-in · `POST /passes/{id}/checkins` |
| US-07 | Sebagai **penjelajah**, saya ingin melihat riwayat tiket dan total langkah/kalori. | Tab Aktif/Selesai; tiket lewat tanggal berlabel Kedaluwarsa. | Tiket, Profil · `GET /users/me/trips` |
| US-08 | Sebagai **kurator**, saya ingin menerbitkan rute baru beserta pos dan ceritanya. | 3–10 pos; harga dasar Rp15.000–25.000; koordinat di Bandung Raya. | Buat rute · `POST /curator/trails` |
| US-09 | Sebagai **kurator**, saya ingin mengedit, menonaktifkan, atau menghapus rute saya. | Rute terjual: pos terkunci & tidak bisa dihapus; rute kurator lain ditolak. | Rute saya · `PUT/PATCH/DELETE /curator/trails/{id}` |
| US-10 | Sebagai **kurator**, saya ingin melihat penjualan dan komisi bulan ini. | Komisi 15% per tiket; aktivitas penjualan & check-in terbaru. | Beranda kurator · `GET /curator/me` |
| US-11 | Sebagai **kelompok lain**, saya ingin mengambil rute terukur dan pos terdekat dengan API key. | Tanpa key → `403 MISSING_API_KEY`; key salah → `403 INVALID_API_KEY`; key aktif → 200 dengan data. | `GET /public/*` |

### 1.5 Kebutuhan fungsional

| ID | Kebutuhan | Dipenuhi oleh |
|----|-----------|---------------|
| F-01 | Registrasi & login penjelajah dan kurator (JWT) | `auth_service.py`, AuthScreen |
| F-02 | Katalog rute dengan filter tema dan urutan terdekat | `trail_service.py`, HomeScreen |
| F-03 | Harga dinamis dari jumlah pos, jam, cuaca, dan event | `pricing_service.py`, `integration_service.py` |
| F-04 | Pembelian tiket dengan validasi jadwal dan bagi hasil 70/15/15 | `pass_service.py` |
| F-05 | Check-in GPS (geofencing Haversine) yang membuka cerita & voucher | `pass_service.py`, CheckinScreen |
| F-06 | Riwayat tiket dan statistik kebugaran | `GET /users/me/trips`, MyPasses & Profile |
| F-07 | Manajemen rute oleh kurator (buat, edit, nonaktifkan, hapus) dan dasbor komisi | `curator_service.py`, layar kurator |
| F-08 | Data tempat sekitar (Kel 1), kesehatan & bahaya (Kel 2), event & cerita (Kel 3) | `integration_service.py` (ACL) |
| F-09 | API B2B untuk kelompok lain dengan `X-API-Key` | `public_service.py` |
| F-10 | Antarmuka dwibahasa ID/EN, termasuk pesan error | `i18n/translations.ts` |

### 1.6 Kebutuhan non-fungsional

| ID | Kebutuhan | Target | Cara memenuhi |
|----|-----------|--------|---------------|
| NF-01 | **Batas sumber daya STB** (2 GB RAM, 4 core ARM) | Tidak hang saat beban | `mem_limit` & `cpus` per container (core 256 MB/0,5 CPU, gateway & tunnel 64 MB/0,25 CPU); cache dibatasi 200 entri; SQLite WAL |
| NF-02 | **Ketersediaan** | Layanan tetap jalan walau partner mati | Timeout 4 detik ke partner, cache TTL, data cache lama, dan nilai cadangan; `restart: unless-stopped` |
| NF-03 | **Keamanan** | Hanya pihak berhak yang mengakses | JWT (bcrypt), API key ter-hash SHA-256 & bisa dinonaktifkan, otorisasi per peran, rahasia di `.env`, hanya `/api/*` terekspos |
| NF-04 | **Perlindungan dari lonjakan** | Server tidak kewalahan | Rate limit Nginx 60 req/menit per IP asli (`CF-Connecting-IP`) → `429` |
| NF-05 | **Koneksi lemah** di lapangan | Aplikasi tidak menggantung atau crash | Timeout 15 detik, 1× retry untuk GET, pesan error jelas, state loading/kosong/error |
| NF-06 | **Kinerja** | Respons cepat | Cache partner (cuaca 30 mnt, event 1 jam, cerita 24 jam, tempat 6 jam); relay & cache foto |
| NF-07 | **Kemudahan pakai** | Alur utama ≤ 3 langkah | Demo 1-klik, pemesanan dalam satu sheet, dwibahasa |
| NF-08 | **Keterpeliharaan** | Mudah diuji & dikembangkan | Lapisan DDD (domain/application/infrastructure/api), 34 uji API + 39 unit test Jest |

---

## 2. Arsitektur Domain-Driven Design (DDD)

**Core subdomain** NusaJalur adalah **Trail Composer** serta **Pass Transaction & Proof-of-Visit**: keduanya pembeda utama yang dibangun sendiri. Konteks lain mendukung inti tersebut.

```mermaid
flowchart TD
    subgraph External [Sistem Eksternal]
        OM[Open-Meteo<br/>Cuaca]
        K1[Kelompok 1<br/>Katalog Tempat]
        K2[Kelompok 2<br/>Kesehatan & Bahaya]
        K3[Kelompok 3<br/>Event & Cerita Budaya]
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

| Konteks | Jenis | Isi & invariant utama | Kode |
|---------|-------|------------------------|------|
| **Trail Composer** | Core | Aggregate `Trail` (berisi `Waypoint`) milik `Curator`. 3–10 pos; harga dasar Rp15.000–25.000; koordinat di Bandung Raya; radius 20–150 m; tema `heritage/kuliner/arsitektur/alam/sejarah`; hanya pemilik yang boleh mengubah; status `ACTIVE/ARCHIVED`; rute terjual tidak bisa dihapus dan posnya terkunci. | [`curator_service.py`](backend/app/application/curator_service.py), [`trail_service.py`](backend/app/application/trail_service.py) |
| **Pass Transaction** | Core | Aggregate `Pass`. Rumus harga; alokasi 70/15/15 yang jumlahnya selalu sama dengan harga; tanggal tidak boleh lampau; kurator tidak bisa membeli; status `ACTIVE → COMPLETED / EXPIRED`. | [`pass_service.py`](backend/app/application/pass_service.py), [`pricing_service.py`](backend/app/application/pricing_service.py) |
| **Proof-of-Visit** | Core | Entitas `Checkin` di dalam `Pass`. Valid bila jarak Haversine ≤ radius dan pada tanggal kunjungan (WIB); idempoten; cerita & voucher baru terbuka setelah valid. | [`pass_service.py`](backend/app/application/pass_service.py) |
| **Konteks Rute** | Supporting · **Anti-Corruption Layer** | Menerjemahkan data Open-Meteo dan Kel 1/2/3 ke model NusaJalur (`RainRiskInfo`, `EventDemandInfo`, bahaya, tempat sekitar). | [`integration_service.py`](backend/app/application/integration_service.py) |
| **Akun & Identitas** | Generic | Aggregate `User` (opsional terhubung ke `Curator`); email unik; bcrypt; JWT. | [`auth_service.py`](backend/app/application/auth_service.py) |
| **Layanan B2B** | **Open Host Service** + *Published Language* | `/public/*` menyajikan pos dan rute terukur dengan skema yang stabil untuk kelompok lain. | [`public_service.py`](backend/app/application/public_service.py) |

Relasi dengan kelompok lain: NusaJalur adalah **customer** (downstream) dari Kel 1, Kel 2, dan Kel 3 dan melindungi modelnya dengan **ACL**; terhadap kelompok kesehatan, NusaJalur adalah **supplier** (upstream) lewat **Open Host Service**.

---

## 3. Peran Pengguna & Aturan Bisnis

### 🚶 Penjelajah · tab **Jelajah · Tiket · Profil**
- Mencari rute (tema, rute terdekat), melihat detail rute, cuaca, event, tempat sekitar, apotek dan peringatan bahaya.
- Memilih tanggal & jam, membeli tiket, lalu check-in GPS di tiap pos; tombol **Google Maps** untuk navigasi jalan kaki.
- Sebelum membeli, cerita lokal dan sebagian tempat sekitar tampil terkunci (pratinjau); itinerary tetap terlihat sebagai etalase.
- Riwayat tiket (Aktif / Selesai, termasuk **Kedaluwarsa**) dan statistik langkah & kalori.

### 🎖️ Kurator lokal · tab **Beranda · Rute saya · Profil**
- **Beranda:** komisi bulan ini & total (15%), jumlah rute, tiket terjual, penjelajah unik, check-in, rute terlaris, aktivitas terbaru.
- **Rute saya:** buat rute baru, **Edit**, **Nonaktifkan/Aktifkan**, dan **Hapus** (khusus rute yang belum terjual).
- **Profil:** nama & bio publik, penjelasan bagi hasil 70/15/15, panduan kurator.
- Kurator **tidak bisa membeli tiket**; detail rute tampil dalam mode pratinjau.

### Aturan bisnis

| Aturan | Keterangan |
|--------|------------|
| **Harga tiket** | `harga dasar rute (Rp15.000–25.000) + Rp5.000 × jumlah pos` |
| **Diskon off-peak** | −20% untuk jam kunjungan 05:00–08:30 |
| **Event demand** | Harga dikali *multiplier* event budaya terdekat (Kel 3), kecuali peluang hujan ≥ 70% |
| **Reschedule gratis** | Ditandai bila peluang hujan ≥ 70% atau ada peringatan bahaya aktif (Kel 2) |
| **Pembagian hasil** | 70% UMKM · 15% kurator · 15% platform, dihitung per tiket |
| **Masa berlaku tiket** | Hanya pada tanggal kunjungan (WIB). Lewat tanggal → `EXPIRED`; sebelum tanggal → `PASS_NOT_YET_VALID` |
| **Jadwal** | Tanggal lampau atau jam yang sudah lewat hari ini ditolak (`VISIT_DATE_IN_PAST`, `VISIT_TIME_PASSED`) |
| **Check-in GPS** | Valid bila jarak Haversine ke pos ≤ radius pos (20–150 m) |
| **Akun kurator** | Tidak bisa membeli tiket (`CURATOR_CANNOT_BUY`) |
| **Kelola rute** | Belum terjual: bebas diedit & dihapus. Sudah terjual: teks, cerita, promo & harga tetap bisa diedit, tetapi pos/koordinat terkunci dan rute hanya bisa dinonaktifkan |
| **Rute nonaktif** | Hilang dari Jelajah & feed B2B; pembelian baru ditolak (`TRAIL_INACTIVE`); tiket yang sudah terjual tetap berlaku |

---

## 4. Arsitektur Sistem & Infrastruktur STB

Infrastruktur dioptimalkan untuk **STB Fiberhome HG680P (Quad-Core ARM Cortex-A53, RAM 2 GB, Armbian Linux)**.

```
 Aplikasi Mobile (Expo/APK)          Kelompok lain (server-to-server)
            │  JWT                               │  X-API-Key
            └──────────────────┬─────────────────┘
                               ▼ HTTPS 443
                 Cloudflare Edge (SSL, proteksi DDoS)
                               │ Cloudflare Tunnel
 ┌─────────────────────────────┼──────────────────────────────────────────────┐
 │ STB HG680P · Armbian        ▼                                              │
 │  cloudflared ──▶ Nginx host (hanya /api/*) ──▶ :8090                       │
 │  ┌──────────────────────────────────────────────────────────────────────┐  │
 │  │ Docker (data-root /mnt/usb/docker)                                   │  │
 │  │  gateway · nginx 1.28              core-service · FastAPI            │  │
 │  │  64 MB · 0,25 CPU        ────────▶ 256 MB · 0,5 CPU                  │  │
 │  │  rate limit 60/mnt (429)           JWT, X-API-Key, geofencing        │  │
 │  │  CORS, log JSON                    cache hasil integrasi 120 dtk     │  │
 │  │                                    SQLite WAL (backend/data/)        │  │
 │  └──────────────────────────────────────────┬───────────────────────────┘  │
 └─────────────────────────────────────────────┼──────────────────────────────┘
                                               │ Tailscale (WireGuard) · X-Internal-Key
                                               ▼
 ┌────────────────────────────────────────────────────────────────────────────┐
 │ Proxmox CT 101 (LXC)                                                       │
 │  integration-service · FastAPI · 128 MB · 0,5 CPU · port 8100              │
 │  ACL: timeout 5 dtk, retry 1×, cache + cachedAt, status live/stale/offline │
 │  API key partner hanya di .env CT 101                                      │
 └──────────┬───────────────────┬───────────────────┬──────────────┬──────────┘
            ▼                   ▼                   ▼              ▼
     Kel 1 · Bolang      Kel 2 · SIGAP        Kel 3 · KKB      Open-Meteo
```

| Komponen | Peran | Batas sumber daya |
|----------|-------|-------------------|
| **cloudflared** | Meneruskan `https://matchabaobei.stei.fun/api/*` ke STB tanpa membuka port | 64 MB · 0,25 CPU · `restart: unless-stopped` |
| **Nginx host** | Proxy port 80 → gateway (port 8090); selain `/api/*` dijawab 404 | — |
| **gateway** (Nginx 1.28-alpine) | CORS, rate limit 60 req/menit per IP asli (`CF-Connecting-IP`), 300 req/menit khusus `/media/`, halaman `429` berformat JSON, log JSON | 64 MB · 0,25 CPU · `restart: unless-stopped` |
| **core-service** (FastAPI) | Seluruh logika domain, autentikasi, aturan harga, relay foto; meneruskan kebutuhan data partner ke integration-service | 256 MB · 0,5 CPU · `restart: unless-stopped` |
| **SQLite (WAL)** | Penyimpanan di volume `backend/data/` | — |
| **integration-service** (CT 101, di luar STB) | Adapter Kel 1/2/3 & Open-Meteo, timeout/retry/cache, `GET /health` & `GET /log` | 128 MB · 0,5 CPU · `restart: unless-stopped` |

Total batas seluruh container adalah **384 MB RAM dan 1 CPU** dari 2 GB RAM dan 4 core STB, sehingga sistem operasi, Nginx host, dan proses lain tetap punya ruang. core-service mendapat porsi terbesar karena memuat Python, cache partner (maks. 200 entri), dan cache foto (±12 MB); gateway dan tunnel cukup 64 MB karena hanya meneruskan trafik. Pemakaian aktual dapat dipantau dengan `docker stats --no-stream` dan `free -h`. Docker disimpan di USB (`/mnt/usb/docker`) agar eMMC STB awet.

**Kenapa integrasi dijalankan di luar STB.**
1. **Sumber daya STB terbatas.** RAM 2 GB dan batas container 384 MB sudah dipakai gateway, core, dan tunnel. Pemanggilan ke empat API luar (koneksi menunggu, retry, cache) dipindah agar tidak bersaing dengan permintaan pengguna.
2. **Ketentuan tugas.** Integrasi antar-kelompok dijalankan sebagai layanan terpisah, dan API key kelompok lain disimpan di satu tempat saja (`.env` CT 101), tidak di STB maupun aplikasi.
3. **Isolasi gangguan.** Bila partner lambat atau CT 101 mati, core tetap menjawab dari cache 120 detik atau nilai cadangan berlabel; aplikasi tidak ikut menggantung.

CT 101 tidak punya IP publik, sehingga STB menjangkaunya lewat **Tailscale** (jaringan privat WireGuard). Cadangannya **Cloudflare Quick Tunnel** dari CT 101 yang tidak memakai token tunnel STB. Detail: [`integration-service/README.txt`](integration-service/README.txt).

| Tautan | Alamat |
|--------|--------|
| API produksi | `https://matchabaobei.stei.fun/api/v1` |
| Swagger / API registry | `https://matchabaobei.stei.fun/api/docs` |
| Kontrak core | [`openapi.yaml`](openapi.yaml) |
| Kontrak integration-service | [`integration-service/openapi.yaml`](integration-service/openapi.yaml) · `http://<IP Tailscale CT 101>:8100/docs` (privat) |
| Kel 1 · Bolang | `https://bertigasamatitut.stei.fun` |
| Kel 2 · SIGAP | `https://coffee.stei.fun/api` |
| Kel 3 · KKB | `https://ciciclaypot.stei.fun` |

**Relay foto Wikimedia.** Wikimedia menolak *User-Agent* bawaan Android (`okhttp`), sehingga aplikasi Android mengambil foto lewat `GET /api/v1/media/wikimedia/{path}`. Backend mengambilnya dengan User-Agent yang sah, menyimpan cache di memori (±12 MB), dan mengirim `Cache-Control` 30 hari.

---

## 5. Pemilihan Teknologi

| Kebutuhan | Pilihan | Alasan (terhadap kendala STB & kebutuhan) | Alternatif yang ditolak |
|-----------|---------|--------------------------------------------|--------------------------|
| Framework API | **FastAPI** (Python 3.11) | Ringan, async, validasi Pydantic, OpenAPI/Swagger otomatis sebagai kontrak API | Django (terlalu berat untuk 256 MB), Express (tanpa validasi & dokumentasi bawaan) |
| Database | **SQLite (WAL)** | Tanpa proses server terpisah sehingga hemat RAM; WAL memungkinkan baca bersamaan saat tulis; cukup untuk beban tugas | PostgreSQL/MySQL (butuh ±150–300 MB tambahan di STB) |
| Gateway | **Nginx 1.28-alpine** | Image kecil (< 10 MB RAM), rate limit & CORS bawaan | Kong/Traefik (lebih berat, fitur berlebih) |
| Akses publik | **Cloudflare Tunnel** | HTTPS & proteksi DDoS tanpa IP publik atau membuka port router | Port forwarding (tidak aman, IP dinamis) |
| Auth pengguna | **JWT** (HS256, bcrypt) | Stateless, cocok untuk aplikasi mobile; tidak perlu tabel sesi | Session cookie (kurang cocok untuk mobile) |
| Auth antar-kelompok | **API key per kelompok** (hash SHA-256) | Sederhana untuk server-to-server, bisa dicabut per kelompok tanpa memengaruhi yang lain | OAuth2 client credentials (berlebihan untuk skala tugas) |
| Integrasi partner | **integration-service terpisah (FastAPI + httpx + cache memori TTL)** di Proxmox CT 101 | Beban pemanggilan partner keluar dari STB; key partner di satu tempat; cache tanpa Redis | Redis (container tambahan); integrasi di dalam core STB (tetap ada sebagai rollback) |
| Jaringan STB ↔ CT 101 | **Tailscale** | Jaringan privat terenkripsi tanpa IP publik atau subdomain baru; jalan juga di LXC tanpa TUN (userspace) | Membuka port publik; memakai ulang tunnel STB (dilarang, token bentrok) |
| Aplikasi | **React Native (Expo SDK 58)** + TypeScript | Satu basis kode Android/iOS, Expo Go untuk uji cepat, EAS untuk APK | Flutter (di luar cakupan mata kuliah) |

---

## 6. Autentikasi & Keamanan

| Pengakses | Mekanisme | Perilaku |
|-----------|-----------|----------|
| Aplikasi mobile | `Authorization: Bearer <JWT>` (berlaku 24 jam) | Tanpa token → `401 MISSING_TOKEN`; token salah/kedaluwarsa → `401 INVALID_TOKEN`, aplikasi otomatis keluar dan meminta login ulang |
| Kelompok lain | `X-API-Key: <key>` | Key disimpan sebagai hash SHA-256; tanpa key → `403 MISSING_API_KEY`; key salah atau dinonaktifkan → `403 INVALID_API_KEY` |
| Semua klien | Rate limit gateway | > 60 req/menit per IP → `429 RATE_LIMIT_EXCEEDED` |

**Otorisasi per peran.** Peran dibedakan lewat `curator_id` pada akun: endpoint `/curator/*` hanya untuk kurator (`403 NOT_A_CURATOR`), kurator hanya bisa mengubah rutenya sendiri (`403 TRAIL_NOT_OWNED`), dan kurator tidak bisa membeli tiket (`403 CURATOR_CANNOT_BUY`). Tiket hanya bisa diakses pemiliknya (`PASS_ACCESS_DENIED`).

**Pengamanan rahasia.**
- `JWT_SECRET_KEY`, API key, dan token Cloudflare dibaca dari `.env` di server, yang tidak masuk git (lihat [`.env.example`](.env.example)).
- API key kelompok partner hanya ada di `.env` server, tidak pernah dikirim ke aplikasi.
- Di aplikasi, token JWT disimpan terenkripsi dengan **`expo-secure-store`** (Keychain iOS / Keystore Android).
- Hanya path `/api/*` yang diekspos ke internet.

---

## 7. Integrasi dengan Kelompok Lain

### 7.1 Ringkasan

| Arah | Kelompok | Base URL | Data | Dipakai untuk fitur |
|------|----------|----------|------|---------------------|
| NusaJalur → | **Kel 1 · `k01-bertiga sama titut`** (Bolang API · Katalog Tempat) | `https://bertigasamatitut.stei.fun` | Tempat wisata, jam buka, foto | Tab **Sekitar**: tempat menarik dalam 2,5 km dari rute, dengan status buka/tutup pada tanggal kunjungan |
| NusaJalur → | **Kel 2 · `k01-coffee`** (SIGAP · Health & Wellbeing) | `https://coffee.stei.fun/api` | Fasilitas kesehatan (apotek), ringkasan stok P3K & obat umum, peringatan bahaya | Tab **Keamanan** (apotek terdekat) dan aturan **reschedule gratis** saat ada bahaya |
| NusaJalur → | **Kel 3 · `k01-cici claypot`** (KKB · Kisah & Kalender Budaya) | `https://ciciclaypot.stei.fun` | Event budaya, cerita budaya sekitar | **Harga dinamis** (multiplier event) dan tab **Sekitar** (event & cerita) |
| NusaJalur → | Open-Meteo (publik) | `https://api.open-meteo.com` | Prakiraan peluang hujan | Harga dinamis & reschedule gratis |
| → NusaJalur | **Kel 2 · `k01-coffee`** | `https://matchabaobei.stei.fun/api/v1/public` | Rute terukur (jarak, langkah, kalori), pos terdekat | Fitur **"Jalan sehat"** di SIGAP: rute sesuai target kalori dan pos wisata terdekat |

### 7.2 Kesepakatan teknis

| Butir | Kel 1 · Bolang | Kel 2 · SIGAP | Kel 3 · KKB |
|-------|----------------|---------------|-------------|
| Endpoint yang dipakai | `GET /api/places?limit=100` | `GET /api/public/faskes?kategori=Apotek` · `GET /api/public/stok-summary` · `GET /api/public/hazard-alerts` | `GET /api/events?lat&lon&radius_km=2&from&to` · `GET /api/stories/nearby?lat&lon&radius_km=2` |
| Autentikasi | Endpoint baca publik; `X-API-Key` dikirim bila diisi | `X-API-Key` per kelompok | Endpoint di atas publik; `/api/feed` butuh `X-API-Key` per kelompok (tidak dipakai) |
| Arti error | — | `401` key salah · `403` key dicabut · `429` kuota habis | — |
| Field yang diandalkan | `id`, `name`, `category`, `lat`, `lon`, `outdoor`, `opening_hours.{mon..sun}`, `photo.url`/`credit` | Apotek: `id`, `name`/`nama`, `lat`, `lon`/`lng`, `address`/`alamat`; stok: `p3k`, `obat_umum`, `confidence`; bahaya: `title`/`type`, `severity`, `lat`, `lon`, `district_code` | Event: `id`, `name`, `start_date`, `end_date`, `setting`, `expected_attendance`, `location_text`/`location`; cerita: `story_id`, `title`, `excerpt` |
| Aturan pemakaian | Radius 2,5 km dari rute; indoor didahulukan bila peluang hujan ≥ 70% | Apotek terdekat (maks. 5) + stok; bahaya dalam 5 km atau wilayah yang sama | Kehadiran > 2000 → harga ×1,2; ≥ 500 → ×1,1 (hanya bila peluang hujan < 70%) |
| Frekuensi panggilan (cache) | Maks. 1×/6 jam | Apotek & stok 1×/10 mnt, bahaya 1×/5 mnt | Event 1×/jam, cerita 1×/24 jam |
| Bila layanan tidak tersedia | Cache lama (`stale`) atau daftar kosong | "Data tidak tersedia"; pembelian tetap jalan | Multiplier 1,0; daftar event kosong |
| Status di README partner | Belum mencantumkan NusaJalur (permintaan dikirim ke Kel 1) | Mencantumkan NusaJalur sebagai pemakai & penyedia | Mencantumkan NusaJalur |

Sebaliknya, NusaJalur menyediakan untuk kelompok lain:

| Endpoint | Parameter | Isi respons |
|----------|-----------|-------------|
| `GET /public/measured-trails` | `min_kcal`, `max_kcal` | `trail_id`, `title`, `theme`, `distance_km`, `est_duration_min`, `est_steps`, `est_kcal`, `difficulty`, `waypoints_count` |
| `GET /public/destinations-nearby` | `lat`, `lon`, `radius_m` | Pos wisata (`name`, `category`, `lat`, `lon`, `distance_m`), rute induk, `umkm_name`, `promo_teaser` |

Kel 2 (SIGAP) memanggil kedua endpoint ini dengan `X-API-Key` untuk fitur "Jalan sehat". Batas pemakaian 60 req/menit per IP; skema dijaga stabil (*Published Language*) dan perubahan diumumkan lewat kontrak OpenAPI.

### 7.3 Ketahanan integrasi

Semua panggilan ke partner melewati satu lapisan (*Anti-Corruption Layer*) di **integration-service** pada CT 101 ([`integration-service/app/`](integration-service/app/)):

1. **Timeout 5 detik** per panggilan (`PARTNER_TIMEOUT_SECONDS`).
2. **Retry 1×** hanya untuk GET yang gagal karena timeout, jaringan, atau 5xx. `401/403/429` tidak diulang, tetapi tercatat di `GET /log`.
3. **Cache respons terakhir yang sukses** dengan label `cachedAt`: cuaca 30 menit, event 1 jam, cerita 24 jam, apotek & stok 10 menit, bahaya 5 menit, tempat 6 jam.
4. **Status per bagian:** `live`, `cache`, `stale` (partner gagal, dipakai cache lama), `offline` (tidak ada cache: daftar kosong). Data **tidak pernah dikarang**.
5. **Cache bertahan saat restart.** Setiap respons partner yang berhasil juga disimpan ke SQLite kecil (`partner_cache.db`) di volume data, baik di integration-service maupun di core STB (`backend/data/`). Setelah container di-restart atau di-rebuild, data terakhir dibaca kembali dari file itu, sehingga saat partner mati aplikasi tetap menampilkan data terakhir, bukan daftar kosong.
6. **Core di STB** memanggil integration-service dengan `X-Internal-Key` (timeout 12 detik, cache 120 detik). Bila CT 101 tidak terjangkau, core memakai cache terakhir atau nilai cadangan (`source: "fallback"`: multiplier 1,0, peluang hujan "unknown", daftar kosong). Status dipetakan ke field `source` yang sudah dipakai aplikasi: `live` / `cache` / `fallback`.
7. **Rollback:** kode integrasi lama di core ([`integration_service.py`](backend/app/application/integration_service.py)) tetap ada dan dipilih dengan `INTEGRATION_MODE=local`; mode CT 101 memakai `INTEGRATION_MODE=remote` ([`remote_integration_service.py`](backend/app/application/remote_integration_service.py)).
8. **Cadangan di aplikasi:** bila backend gagal memuat data partner, aplikasi mengambil langsung endpoint publik Kel 1 dan Kel 3 dengan timeout 8 detik ([`partners.ts`](mobile/src/api/partners.ts)).

### 7.4 Bukti pemanggilan

Log lengkap ada di [`docs/bukti-integrasi.md`](docs/bukti-integrasi.md). Cuplikan pemanggilan ke server produksi pada **10 Desember 2026, 08.32 WIB**:

| Endpoint NusaJalur | Partner | HTTP | `source` | Data yang diterima |
|--------------------|---------|------|----------|--------------------|
| `GET /trails/trail-braga-heritage/pricing?visit_time=07:00` | Open-Meteo + Kel 3 | 200 | `live` | Peluang hujan 93%; event "Pasar Kuliner Sunda Cihapit" (multiplier 1,1) |
| `GET /trails/trail-braga-heritage/nearby-places` | Kel 1 | 200 | `live` | Museum Mandala Wangsit (272 m), Gedung Indonesia Menggugat (454 m), dst. |
| `GET /trails/trail-braga-heritage/cultural-context` | Kel 3 | 200 | `live` | Event "Braga Malam Budaya", "Gelar Tari Jaipongan", dst. |
| `GET /trails/trail-braga-heritage/health-support` | Kel 2 | 200 | `fallback` | Server Kel 2 sedang offline (Cloudflare 1033); NusaJalur tetap menjawab 200 dengan label "data bahaya tidak tersedia" |

Baris terakhir sekaligus menjadi bukti skenario gangguan: saat satu partner mati, layanan dan aplikasi NusaJalur tetap berjalan.

---

## 8. Analisis Skenario Gangguan

| Skenario | Dampak tanpa penanganan | Penanganan di NusaJalur |
|----------|-------------------------|-------------------------|
| **API kelompok lain mati / lambat** | Halaman detail rute menggantung, pembelian gagal | Timeout 5 detik + retry 1× di integration-service → cache lama (`stale`) → daftar kosong (`offline`); harga tetap dihitung (multiplier 1,0); aplikasi menampilkan pesan, tidak crash. Teruji saat Kel 2 offline (lihat §7.4) |
| **API partner dicabut permanen** | Bagian dari partner hilang | Data terakhir yang tersimpan di `partner_cache.db` tetap ditampilkan, juga setelah restart; fitur inti (rute, tiket, check-in) tidak bergantung pada partner |
| **Partner membalas 401/403** (key salah/dicabut) | Data partner hilang tanpa penjelasan | Diperlakukan sama seperti partner mati (cache/fallback); status dan latensi setiap panggilan tercatat di `GET /log` integration-service; key diperbarui lewat `.env` CT 101 tanpa ubah kode |
| **Partner membalas 429** | Panggilan terus ditolak | Cache TTL membatasi frekuensi panggilan (mis. tempat 1×/6 jam), sehingga kuota partner jarang tersentuh; saat ditolak dipakai cache |
| **Lonjakan permintaan ke NusaJalur** | STB kehabisan RAM/CPU dan hang | Rate limit 60 req/menit per IP di gateway (`429` JSON); `mem_limit`/`cpus` per container; cache mengurangi kerja ulang; Cloudflare menyerap trafik di edge |
| **Aplikasi menerima 429** | Pengguna bingung | Kode `RATE_LIMIT_EXCEEDED` diterjemahkan: "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi." |
| **Koneksi pengguna lemah / putus** | Layar loading tanpa akhir | Timeout 15 detik di aplikasi, 1× retry otomatis untuk GET (bukan POST, agar tiket tidak terbeli dua kali), pesan `NETWORK_ERROR`/`TIMEOUT` yang jelas |
| **Token kedaluwarsa** | Semua request gagal diam-diam | Backend `401 INVALID_TOKEN` → aplikasi menghapus sesi dan kembali ke layar masuk dengan pesan "Sesi kamu sudah berakhir" |
| **CT 101 / Tailscale putus** | Data partner tidak bisa diambil | Core memakai cache 120 detik lalu nilai cadangan berlabel; harga tetap dihitung; bisa rollback ke `INTEGRATION_MODE=local` tanpa ubah kode |
| **STB mati / restart** | Layanan tidak bisa diakses | `restart: unless-stopped` menyalakan ulang container otomatis; data aman di volume SQLite |
| **Container core-service crash** | API 502 | Docker me-restart container; gateway mengembalikan 502 sementara, aplikasi menampilkan pesan dan bisa dicoba ulang |

---

## 9. Daftar Endpoint API

Semua endpoint berawalan `/api/v1`. Kontrak lengkap: [`openapi.yaml`](openapi.yaml) dan Swagger UI (`/api/docs`).

### Publik

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| `GET` | `/health` | Status server |
| `POST` | `/auth/register` | Daftar akun; `as_curator: true` sekaligus membuat profil kurator |
| `POST` | `/auth/login` | Login & terbitkan JWT |
| `GET` | `/media/wikimedia/{path}` | Relay foto Wikimedia (untuk Android) |

### Pengguna & penjelajah (JWT)

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| `GET` / `PUT` | `/users/me` | Profil pengguna / ubah nama & email |
| `PUT` | `/users/me/password` | Ganti kata sandi |
| `GET` | `/users/me/trips` | Riwayat tiket & total langkah / kalori |
| `GET` | `/trails` | Daftar rute (`city`, `theme`, `max_duration_min`, `lat`, `lon`) |
| `GET` | `/trails/{trail_id}` | Detail rute & pos |
| `GET` | `/trails/{trail_id}/pricing` | Harga dinamis (`visit_time`, `visit_date`) + risiko hujan & event |
| `GET` | `/trails/{trail_id}/cultural-context` | Event & cerita budaya sekitar (Kel 3) |
| `GET` | `/trails/{trail_id}/health-support` | Apotek & peringatan bahaya (Kel 2) |
| `GET` | `/trails/{trail_id}/nearby-places` | Tempat wisata sekitar rute (Kel 1) |
| `POST` | `/passes` | Beli tiket (ditolak untuk akun kurator) |
| `POST` | `/passes/{pass_id}/checkins` | Check-in GPS di pos |

### Kurator (JWT akun kurator)

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| `GET` / `PATCH` | `/curator/me` | Dasbor komisi & aktivitas / ubah nama & bio |
| `POST` | `/curator/trails` | Terbitkan rute baru |
| `GET` / `PUT` | `/curator/trails/{trail_id}` | Data untuk form edit / simpan perubahan (`409 TRAIL_STOPS_LOCKED` bila pos diubah setelah terjual) |
| `PATCH` | `/curator/trails/{trail_id}/status` | `ARCHIVED` atau `ACTIVE` |
| `DELETE` | `/curator/trails/{trail_id}` | Hapus rute yang belum terjual (`409 TRAIL_HAS_PASSES` bila sudah) |

### B2B (`X-API-Key`)

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| `GET` | `/public/destinations-nearby` | Pos wisata & UMKM terdekat (`lat`, `lon`, `radius_m`) |
| `GET` | `/public/measured-trails` | Rute terukur untuk kebugaran (`min_kcal`, `max_kcal`) |

### Format error & kode status

```json
{ "error": { "code": "PASS_EXPIRED", "message": "..." } }
```

| Status | Kapan | Contoh kode |
|--------|-------|-------------|
| `400` | Aturan bisnis dilanggar | `VISIT_DATE_IN_PAST`, `CHECKIN_OUT_OF_RANGE`, `PASS_EXPIRED`, `TRAIL_INACTIVE`, `EMAIL_ALREADY_REGISTERED` |
| `401` | Tanpa token / token tidak valid | `MISSING_TOKEN`, `INVALID_TOKEN`, `INVALID_CREDENTIALS` |
| `403` | Tidak berhak | `NOT_A_CURATOR`, `TRAIL_NOT_OWNED`, `CURATOR_CANNOT_BUY`, `MISSING_API_KEY`, `INVALID_API_KEY` |
| `404` | Data tidak ada | `TRAIL_NOT_FOUND`, `PASS_NOT_FOUND` |
| `409` | Konflik dengan data yang sudah ada | `TRAIL_STOPS_LOCKED`, `TRAIL_HAS_PASSES` |
| `422` | Validasi input gagal | `VALIDATION_ERROR` |
| `429` | Rate limit gateway | `RATE_LIMIT_EXCEEDED` |

---

## 10. Contoh Request & Response

### Login akun demo
```bash
curl -X POST https://matchabaobei.stei.fun/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "demo@nusajalur.id", "password": "demo1234"}'
```
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "user": { "id": "usr-demo-nusajalur-2026", "email": "demo@nusajalur.id", "full_name": "Penjelajah Bandung (Demo Akun)", "curator_id": null }
}
```

### Harga dinamis (memakai Open-Meteo & Kel 3)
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
  "rain_risk": { "probability": 93, "level": "high", "source": "live" },
  "event_demand": { "event_name": "Pasar Kuliner Sunda Cihapit", "multiplier": 1.1, "source": "live" },
  "hazard_active": false,
  "reschedule_free": true
}
```
*(Peluang hujan ≥ 70%, sehingga multiplier event tidak dikenakan dan reschedule gratis.)*

### Beli tiket
```bash
curl -X POST https://matchabaobei.stei.fun/api/v1/passes \
  -H "Authorization: Bearer <TOKEN_JWT>" -H "Content-Type: application/json" \
  -d '{"trail_id": "trail-braga-heritage", "visit_date": "2026-12-13", "visit_time": "07:00"}'
```
```json
{
  "id": "289d2fb5-4b34-4d2f-9166-d241d87f3990",
  "trail_id": "trail-braga-heritage",
  "status": "ACTIVE",
  "total_price_idr": 36000,
  "allocation": { "total_price_idr": 36000, "umkm_allocation_idr": 25200, "curator_allocation_idr": 5400, "platform_fee_idr": 5400 },
  "total_waypoints": 4,
  "checked_in_count": 0
}
```

### Check-in GPS (pada tanggal kunjungan)
```bash
curl -X POST https://matchabaobei.stei.fun/api/v1/passes/<PASS_ID>/checkins \
  -H "Authorization: Bearer <TOKEN_JWT>" -H "Content-Type: application/json" \
  -d '{"waypoint_id": "wp-braga-01", "user_lat": -6.921132, "user_lon": 107.609653}'
```
Respons berisi `distance_m`, `radius_m`, `is_valid`, `story_text`, `umkm_name`, `voucher_code`, dan `voucher_desc`. Di luar radius → `CHECKIN_OUT_OF_RANGE`; lewat tanggal → `PASS_EXPIRED`.

### Dasbor kurator
```bash
curl https://matchabaobei.stei.fun/api/v1/curator/me -H "Authorization: Bearer <TOKEN_JWT_KURATOR>"
```
```json
{
  "curator": { "id": "cur-ridwan-heritage", "name": "Kang Ridwan Budaya", "badge": "Kurator Utama Bandung Heritage" },
  "trails_count": 8, "passes_sold": 2, "walkers": 1, "checkins": 0,
  "commission_idr": 10800, "commission_month_idr": 10800,
  "recent_activity": [ { "kind": "SALE", "trail_title": "Jelajah Kolonial & Art Deco Braga - Asia Afrika", "amount_idr": 5400 } ]
}
```

### B2B: rute terukur & pos terdekat
```bash
curl "https://matchabaobei.stei.fun/api/v1/public/measured-trails?min_kcal=150&max_kcal=260" \
  -H "X-API-Key: nj_live_matchabaobei_tst2026_secret_key"

curl "https://matchabaobei.stei.fun/api/v1/public/destinations-nearby?lat=-6.921132&lon=107.609653&radius_m=1500" \
  -H "X-API-Key: nj_live_matchabaobei_tst2026_secret_key"
```

---

## 11. API Key untuk Kelompok Lain

- **Header:** `X-API-Key: <API_KEY>`
- **Key uji (untuk penilaian & kelompok partner):** `nj_live_matchabaobei_tst2026_secret_key`
- **Cara mendapatkan:** hubungi anggota peran A (Sherry Eunike). Setiap kelompok mendapat **satu key sendiri**, dicatat di tabel `api_keys` bersama nama kelompok pemiliknya.
- **Penyimpanan:** hanya hash SHA-256 yang disimpan di database, bukan key aslinya.
- **Mencabut key** (tanpa memengaruhi kelompok lain), dijalankan di STB:
  ```bash
  docker compose exec core-service python -c "
  from app.infrastructure.database import SessionLocal
  from app.domain.models import ApiKey
  db = SessionLocal(); k = db.query(ApiKey).filter(ApiKey.owner_group.like('%Belva%')).first()
  k.is_active = False; db.commit(); print('dicabut:', k.name)"
  ```
  Setelah itu key tersebut langsung mendapat `403 INVALID_API_KEY`.

---

## 12. Aplikasi Mobile

### 12.1 Navigasi (stack + bottom tab)

```
Stack (belum login):  Welcome ──▶ Auth (Masuk / Daftar)
Stack (sudah login):  Tab ──▶ TrailDetail · Checkin · CuratorNewTrail
  Tab penjelajah:     Jelajah · Tiket · Profil
  Tab kurator:        Beranda · Rute saya · Profil
```

### 12.2 Layar

| # | Layar | Isi |
|---|-------|-----|
| 1 | **Welcome & Auth** | Pilihan peran *Penjelajah / Kurator lokal*, validasi form, tombol **Demo pengguna** dan **Demo kurator**, pemilih bahasa & server |
| 2 | **Jelajah** | Pencarian, filter tema, kartu "Rute di dekatmu" berbasis GPS, daftar rute berfoto |
| 3 | **Detail rute** | Jarak, durasi, kalori, langkah, cuaca, urutan pos, info kurator, tab *Sekitar* (Kel 1 & 3) dan *Keamanan* (Kel 2), Google Maps, sheet pemesanan tanggal & jam |
| 4 | **Check-in** | Daftar pos, verifikasi GPS, cerita & voucher yang terbuka, navigasi ke pos berikutnya |
| 5 | **Tiket saya** | Tab Aktif / Selesai, label Kedaluwarsa |
| 6 | **Profil penjelajah** | Total langkah & kalori, jumlah tiket & rute selesai, edit profil & password, bahasa, server |
| 7 | **Beranda kurator** | Komisi bulan ini & total, statistik, rute terlaris, aktivitas terbaru |
| 8 | **Rute saya** | Performa tiap rute, status, Edit / Nonaktifkan / Hapus |
| 9 | **Buat / edit rute** | Form 3–10 pos, "Pakai lokasiku", pratinjau bagi hasil; pos terkunci bila rute sudah terjual |
| 10 | **Profil kurator** | Profil publik & bio, penjelasan 70/15/15, panduan kurator |

### 12.3 State & ApiService

| Bagian | File | Keterangan |
|--------|------|------------|
| Klien HTTP | [`src/api/client.ts`](mobile/src/api/client.ts) | Base URL, header `Authorization`, format error `ApiError(code, message, status)`, timeout, retry, sesi kedaluwarsa |
| Service | [`src/api/apiService.ts`](mobile/src/api/apiService.ts) | Satu fungsi per endpoint backend (auth, trails, passes, curator, partner) |
| Cadangan partner | [`src/api/partners.ts`](mobile/src/api/partners.ts) | Akses langsung endpoint publik Kel 1 & Kel 3 bila backend tidak menyediakan data |
| State global | [`AuthContext`](mobile/src/context/AuthContext.tsx), [`LanguageContext`](mobile/src/context/LanguageContext.tsx) | Sesi login & peran; bahasa ID/EN |
| Hook data | [`usePartnerData`](mobile/src/hooks/usePartnerData.ts), [`useCuratorDashboard`](mobile/src/hooks/useCuratorDashboard.ts) | Status loading / error / kosong untuk tiap sumber data |

### 12.4 Penanganan kondisi

| Kondisi | Perilaku aplikasi |
|---------|-------------------|
| Memuat data | Indikator loading |
| Data kosong | Pesan yang menjelaskan, mis. "Belum ada tiket — pilih rute di tab Jelajah", "Belum ada rute yang cocok" |
| Server tidak menjawab > 15 detik | Request dibatalkan (`TIMEOUT`) dan pesan "Server terlalu lama merespons" |
| Jaringan putus | GET dicoba ulang 1× setelah 0,8 detik; bila tetap gagal muncul `NETWORK_ERROR` |
| API kelompok lain mati | Kartu partner menampilkan label sumber data (*langsung / tersimpan / data lama / terputus*) dan pesan kosong; layar lain tetap berfungsi |
| Rate limit (`429`) | "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi." |
| Token kedaluwarsa (`401`) | Sesi dihapus, kembali ke layar masuk dengan pesan |
| Error bisnis (mis. `CURATOR_CANNOT_BUY`) | Kode diterjemahkan ke bahasa yang dipilih |

### 12.5 Pengaturan
- **Bahasa:** ID/EN, termasuk pesan error dari server.
- **Server backend:** Profil → Server. Default **produksi** `https://matchabaobei.stei.fun/api/v1`; tersedia juga lokal & LAN untuk pengembangan.
- Tombol gerigi melayang di layar adalah alat developer **Expo Go**, bukan bagian aplikasi.

---

## 13. Pengujian

Laporan lengkap (unit test, uji fungsional, uji integrasi API, bug yang ditemukan): [`docs/Laporan_Testing.md`](docs/Laporan_Testing.md) · [PDF](docs/Laporan_Testing.pdf).

### 13.1 Uji API backend — 34/34 lulus

Skrip [`backend/scripts/test_api.py`](backend/scripts/test_api.py) menguji endpoint dan invariant domain dari ujung ke ujung. Jalankan pada **database sementara**:

```bash
cd backend
export DATABASE_URL=sqlite:///./data/test.db      # PowerShell: $env:DATABASE_URL="sqlite:///./data/test.db"
python scripts/seed.py
python scripts/test_api.py
```

| ID | Konteks | Yang diuji | Hasil yang diharapkan |
|----|---------|------------|-----------------------|
| T01–T04 | Akun | Health, login penjelajah & kurator demo, daftar `as_curator` | 200/201, `curator_id` sesuai peran |
| T05–T07 | Trail Composer | Katalog 20 rute, urutan terdekat, detail pos | Braga terdekat dari Asia Afrika |
| T08–T10 | Pass Transaction | Rumus harga, diskon off-peak, bagi hasil | Sesuai rumus; 70/15/15 = harga tiket |
| T11–T12 | Pass Transaction | Tanggal lampau; kurator membeli | `VISIT_DATE_IN_PAST`; `CURATOR_CANNOT_BUY` |
| T13–T17 | Proof-of-Visit | Check-in jauh vs tepat; tiket besok/kemarin; riwayat | `CHECKIN_OUT_OF_RANGE`; cerita terbuka; `PASS_NOT_YET_VALID`, `PASS_EXPIRED`, `EXPIRED` |
| T18–T24 | Trail Composer | Dasbor kurator, akses penjelajah, terbitkan rute, validasi | Komisi terisi; `NOT_A_CURATOR`; 422 untuk data tidak valid |
| T25–T31 | Trail Composer | Edit, kepemilikan, kunci pos, hapus, nonaktifkan, aktifkan | `TRAIL_NOT_OWNED`, `TRAIL_STOPS_LOCKED`, `TRAIL_HAS_PASSES`, `TRAIL_INACTIVE`, 204 |
| T32–T33 | Layanan B2B | `destinations-nearby`, `measured-trails` | 200 dengan data |
| T34 | Semua | Format error 401/403/404/422 | `{"error": {"code", "message"}}` |

### 13.2 Unit test aplikasi (Jest) — 39/39 lulus

```bash
cd mobile
npm test                 # jalankan semua test
npm run test:coverage    # dengan laporan cakupan
```

| File | Jumlah | Yang diuji |
|------|--------|------------|
| [`__tests__/api-client.test.ts`](mobile/__tests__/api-client.test.ts) | 15 | URL server https, token di SecureStore (+ migrasi), header Bearer, format error, 429, retry GET, POST tidak diulang, timeout, sesi kedaluwarsa |
| [`__tests__/errors.test.ts`](mobile/__tests__/errors.test.ts) | 5 | Terjemahan kode error ID/EN, pesan jarak check-in, 429 |
| [`__tests__/logic.test.ts`](mobile/__tests__/logic.test.ts) | 14 | Haversine, pembagian jarak/langkah/kalori per pos, status tiket (hari ini/besok/kemarin/selesai), format rupiah & waktu |
| [`__tests__/ui.test.tsx`](mobile/__tests__/ui.test.tsx) | 5 | Komponen `PillButton`, `Avatar`, `ProgressBar` |

Fetch di-*mock* untuk unit test; integrasi dengan API sungguhan diuji lewat uji fungsional dan `test_api.py`.

### 13.3 Uji integration-service — 17/17 lulus

```bash
cd integration-service
pip install -r requirements-dev.txt
python -m pytest -q
```

| Yang diuji | Hasil yang diharapkan |
|------------|-----------------------|
| `X-Internal-Key` tidak ada / salah / belum diatur | `401 INVALID_INTERNAL_KEY` / `503 INTERNAL_KEY_NOT_SET`; `/health` tetap publik |
| Retry | GET diulang 1× saat 5xx/timeout; 4xx tidak diulang |
| Cache | `live` → `cache` dalam TTL → `stale` dengan `cachedAt` lama saat partner gagal → `offline` + daftar kosong bila tidak ada cache |
| Cache disk | Setelah restart (memori kosong) dan partner mati, data terakhir dibaca dari `partner_cache.db` dengan `cachedAt` aslinya |
| Adapter Kel 1 | Radius 2,5 km, indoor didahulukan saat peluang hujan ≥ 70% |
| Adapter Kel 2 / Kel 3 | Header `X-API-Key`, penggabungan stok apotek, normalisasi `expected_attendance` & lokasi, radius 2 km |
| Validasi | `stops` tidak valid → `422 VALIDATION_ERROR` |
| `/v1/route-context` & `/log` | Cuaca + event + bahaya digabung dalam satu respons; log mencatat panggilan tanpa menyimpan key |

`test_api.py` (34/34) juga lulus pada **kedua mode** core: `INTEGRATION_MODE=local` dan `INTEGRATION_MODE=remote` (terhubung ke integration-service). Saat integration-service dimatikan atau key internal salah, semua endpoint integrasi tetap `200` dengan `source: "fallback"`.

---

## 14. Struktur Direktori

```
NusaJalur-matchabaobei/
├── backend/
│   ├── app/
│   │   ├── main.py                 # Inisialisasi FastAPI, router, ensure_schema()
│   │   ├── core/                   # Config, security, exceptions, utils (Haversine, harga, bagi hasil)
│   │   ├── domain/                 # Model ORM & schema DTO
│   │   ├── infrastructure/         # Database & repository
│   │   ├── application/            # Service: auth, trail, pricing, pass, curator, integration (lokal & remote), public
│   │   └── api/v1/endpoints/       # health, auth, users, trails, passes, curator, media, public
│   ├── docker/
│   │   ├── core/Dockerfile         # Python 3.11-slim (ARM64 & AMD64)
│   │   └── gateway/nginx.conf      # Reverse proxy, rate limit, 429 JSON
│   ├── scripts/                    # seed.py, export_openapi.py, test_api.py
│   ├── data/                       # nusajalur.db (tidak masuk git)
│   ├── requirements.txt
│   └── docker-compose.yml          # core-service, gateway, tunnel
├── mobile/
│   ├── __tests__/                  # Unit test Jest
│   ├── src/
│   │   ├── api/                    # client.ts, apiService.ts, partners.ts
│   │   ├── components/             # UI kit, AccountSettings, EditProfileSheet, ServerSheet
│   │   ├── context/                # AuthContext, LanguageContext
│   │   ├── hooks/                  # usePartnerData, useCuratorDashboard
│   │   ├── i18n/                   # Kamus ID/EN (termasuk pesan error backend)
│   │   ├── navigation/             # Tab penjelajah vs tab kurator
│   │   ├── screens/                # 11 layar
│   │   ├── theme/                  # Warna & aset foto rute
│   │   └── utils/                  # format, lokasi, tiket, error, gambar, peta
│   ├── app.json · eas.json         # Konfigurasi Expo & build EAS
│   └── jest.setup.js
├── integration-service/            # Layanan integrasi di Proxmox CT 101 (di luar STB)
│   ├── app/                        # main.py, partner_client.py (timeout/retry/cache memori + disk), adapters/ (kel1, kel2, kel3, weather)
│   ├── scripts/                    # setup_tailscale.sh, quick_tunnel.sh, stb_set_integration_url.sh
│   ├── tests/                      # pytest
│   ├── Dockerfile · docker-compose.yml · .env.example
│   ├── openapi.yaml                # Kontrak integration-service
│   └── README.txt
├── docs/                           # Laporan testing, bukti integrasi
├── openapi.yaml                    # Kontrak API (hasil export_openapi.py)
├── .env.example
├── README.md · README.pdf
```

---

## 15. Cara Menjalankan (Lokal)

**Prasyarat:** Python 3.11+, Node.js 18+, Docker (opsional), HP dengan **Expo Go**.

### Backend
```bash
git clone https://github.com/gasukabawang/nusajalur-matchabaobei.git
cd nusajalur-matchabaobei
pip install -r backend/requirements.txt
cp .env.example .env                # isi JWT_SECRET_KEY & API key kelompok partner
python backend/scripts/seed.py      # 20 rute, 3 kurator, akun demo, API key
python -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000 --reload
```
API lokal `http://localhost:8000/api/v1` · Swagger `http://localhost:8000/api/docs`.

### Aplikasi
```bash
cd mobile
npm install
npx expo start          # --tunnel bila HP & laptop beda jaringan, -c untuk hapus cache
```
Scan QR code dengan **Expo Go** (Android) atau Kamera (iOS).

---

## 16. Deploy & Update di STB

> ⚠️ STB menjalankan branch **`main`**. Branch `integrasi` adalah branch kerja mobile yang digabung ke `main`.

### Update rutin
```bash
cd ~/nusajalur-matchabaobei/backend
git pull origin main
docker compose up -d --build core-service
docker compose restart gateway                          # bila nginx.conf berubah
docker compose exec core-service python scripts/seed.py # bila data seed berubah
```
- Saat build, langkah `COPY app/ ./app/` tidak boleh `CACHED`; kalau masih, kode belum ter-pull.
- `seed.py` aman dijalankan ulang (data diperbarui, bukan diduplikasi).
- Bila `git pull` gagal karena perubahan lokal khusus STB: `git stash` → `git pull` → `git stash pop`.
- Perubahan yang hanya menyentuh `mobile/`, `docs/`, atau README **tidak perlu** build ulang di STB.

### Setup awal STB
1. **Docker di USB** (`/etc/docker/daemon.json`):
   ```json
   { "data-root": "/mnt/usb/docker", "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "3" } }
   ```
   lalu `sudo systemctl restart docker`.
2. **Jalankan container:**
   ```bash
   cp .env.example .env && nano .env
   docker compose up -d --build
   docker compose exec core-service python scripts/seed.py
   ```
3. **Nginx host** (`/etc/nginx/sites-available/matchabaobei`):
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
       location / { return 404 "Hanya rute /api/* yang diekspos ke publik."; }
   }
   ```
4. **Cloudflared:** `sudo systemctl enable --now cloudflared`.

### Integration-service di Proxmox CT 101

Panduan lengkap: [`integration-service/README.txt`](integration-service/README.txt). Ringkasnya:

1. **Di CT 101** (replika standby & tunnel yang di-stop tidak disentuh):
   ```bash
   cd ~/nusajalur-matchabaobei && git pull origin main
   cd integration-service
   cp .env.example .env && nano .env        # INTERNAL_KEY (openssl rand -hex 32), KEL2_API_KEY, dst.
   sudo docker compose up -d --build
   curl -s http://127.0.0.1:8100/health
   sudo bash scripts/setup_tailscale.sh nusajalur-ct101
   ```
2. **Di STB:** pasang Tailscale ke tailnet yang sama, lalu isi `INTEGRATION_INTERNAL_KEY` di `backend/.env` dan jalankan:
   ```bash
   sudo bash integration-service/scripts/setup_tailscale.sh nusajalur-stb
   sudo bash integration-service/scripts/stb_mss_clamp.sh      # sekali: MTU Docker 1500 vs Tailscale 1280
   bash integration-service/scripts/stb_set_integration_url.sh http://<IP Tailscale CT 101>:8100
   ```
   Skrip mengubah `INTEGRATION_MODE=remote`, membuat ulang **core-service saja**, dan mengecek `/health` dari dalam container. Setelah teruji, kosongkan `KEL*_API_KEY` di `.env` STB.
3. **Rollback:** `bash integration-service/scripts/stb_set_integration_url.sh --local`.

---

## 17. Build APK Android

Konfigurasi di [`mobile/eas.json`](mobile/eas.json): profil `preview` menghasilkan **APK**, `production` menghasilkan AAB.

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```
Unduh APK dari link di terminal (atau expo.dev), lalu simpan sebagai `Aplikasi_Release.apk`. APK otomatis memakai server produksi `https://matchabaobei.stei.fun/api/v1`. Ikon dan splash diatur di [`mobile/app.json`](mobile/app.json) (`assets/`).

---

## 18. Kredensial Demo

| Komponen | Nilai |
|----------|-------|
| Base URL API | `https://matchabaobei.stei.fun/api/v1` |
| Akun penjelajah | `demo@nusajalur.id` / `demo1234` |
| Akun kurator | `kurator@nusajalur.id` / `kurator1234` (Kang Ridwan Budaya, 8 rute) |
| API key B2B | `nj_live_matchabaobei_tst2026_secret_key` |
| Swagger UI | `https://matchabaobei.stei.fun/api/docs` |

Di aplikasi, kedua akun bisa dipakai lewat tombol **Demo pengguna** dan **Demo kurator** di layar masuk.

---

## 19. Daftar Rute Budaya Bandung

**20 rute** yang dikelola 3 kurator: **Kang Ridwan Budaya** (heritage & sejarah), **Teh Annisa Jelajah** (alam & kebugaran), dan **Abah Dadang Priangan** (kuliner). Harga tiket = harga dasar + Rp5.000 × jumlah pos, sebelum diskon off-peak.

| # | Rute (`id`) | Tema | Jarak · Durasi | Kalori | Pos | Harga |
|---|-------------|------|----------------|--------|-----|-------|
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

© 2026 **Kelompok matchabaobei (K01)** · Sherry Eunike (18224075) & Salma Az Zahra (18224015) · Tugas Besar II3160 TST × II3140 PWAM, STEI ITB.
