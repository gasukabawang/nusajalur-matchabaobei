# Laporan Pengujian — NusaJalur

**Kelompok:** k01-matchabaobei · **Anggota:** Sherry Eunike (18224075, Peran A · Backend & Bisnis) · Salma Az Zahra (18224015, Peran B · Mobile Developer)

**Tanggal pengujian:** 10 Desember 2026 · **Commit:** cabang `main`

## 1. Ringkasan

| Jenis pengujian | Alat | Jumlah | Hasil |
|---|---|---|---|
| Unit test aplikasi mobile | Jest 30 + jest-expo + React Native Testing Library | 39 | **39 lulus** |
| Uji API & invariant domain backend | `backend/scripts/test_api.py` (FastAPI TestClient) | 34 | **34 lulus** (mode `local` dan `remote`) |
| Unit test integration-service (CT 101) | pytest + FastAPI TestClient, partner di-*mock* | 17 | **17 lulus** |
| Uji end-to-end core → integration-service | Core mode `remote` + integration-service lokal ke API partner sungguhan | 6 skenario | **Sesuai harapan** (lihat §6.1) |
| Uji partner mati & restart | Core mode `local`, API partner diarahkan ke alamat mati | 4 skenario | **Sesuai harapan** (lihat §6.2) |
| Uji integrasi API produksi (termasuk API kelompok lain) | Request HTTP ke `https://matchabaobei.stei.fun` | 10 skenario | **Sesuai harapan** (lihat §5) |
| Uji fungsional aplikasi | Uji manual di APK / Expo Go | 24 skenario | **18 dijalankan: 17 lulus, 1 sebagian** (F12); 6 belum (lihat §4) |
| Typecheck & lint | `tsc --noEmit`, `expo lint` | — | Typecheck lulus; lint tanpa temuan baru |

## 2. Lingkungan

| Komponen | Versi / lokasi |
|---|---|
| Backend | FastAPI, Python 3.11 (container) / 3.13 (lokal), SQLite WAL |
| Server produksi | STB HG680P (Armbian) via Cloudflare Tunnel, `https://matchabaobei.stei.fun/api/v1` |
| Aplikasi | Expo SDK 58, React Native 0.88, TypeScript |
| Unit test | `jest ~30.5`, `jest-expo ~58.0`, `@testing-library/react-native ^14.1` |
| Integration-service | FastAPI + httpx (Python 3.11 container / 3.13 lokal), pytest; target Proxmox CT 101 |

Cara menjalankan:

```bash
# Unit test aplikasi
cd mobile && npm test            # npm run test:coverage untuk cakupan

# Uji API backend (pada database sementara)
cd backend
export DATABASE_URL=sqlite:///./data/test.db   # PowerShell: $env:DATABASE_URL="sqlite:///./data/test.db"
python scripts/seed.py && python scripts/test_api.py

# Unit test integration-service
cd integration-service && pip install -r requirements-dev.txt && python -m pytest -q
```

## 3. Unit test aplikasi (Jest) — 39/39 lulus

Native module yang tidak tersedia di Node (AsyncStorage, SecureStore, ikon) diganti *test double* di `mobile/jest.setup.js`; `fetch` di-*mock* per test agar setiap kondisi jaringan dapat disimulasikan.

### 3.1 Klien API (`src/api/client.ts`) — `__tests__/api-client.test.ts` (15 test)

| No | Kelompok | Test | Hasil |
|---|---|---|---|
| U01 | alamat server | memakai server produksi https bila belum ada pilihan | ✅ Lulus |
| U02 | alamat server | membuang garis miring di akhir alamat server pilihan | ✅ Lulus |
| U03 | token login | disimpan di SecureStore, bukan AsyncStorage | ✅ Lulus |
| U04 | token login | memindahkan token lama dari AsyncStorage ke SecureStore | ✅ Lulus |
| U05 | token login | dikirim sebagai header Authorization: Bearer | ✅ Lulus |
| U06 | token login | tidak mengirim Authorization setelah logout | ✅ Lulus |
| U07 | penanganan error | meneruskan kode error dari format { error: { code, message } } | ✅ Lulus |
| U08 | penanganan error | memberi kode `HTTP_<status>` bila respons bukan JSON | ✅ Lulus |
| U09 | penanganan error | meneruskan 429 dari rate limit gateway | ✅ Lulus |
| U10 | ketahanan jaringan | mengulang GET sekali saat jaringan putus, lalu berhasil | ✅ Lulus |
| U11 | ketahanan jaringan | memberi NETWORK_ERROR bila percobaan ulang juga gagal | ✅ Lulus |
| U12 | ketahanan jaringan | tidak mengulang POST, agar tiket tidak terbeli dua kali | ✅ Lulus |
| U13 | ketahanan jaringan | membatalkan request yang melewati batas waktu dengan kode TIMEOUT | ✅ Lulus |
| U14 | sesi kedaluwarsa | memanggil handler logout saat token ditolak server | ✅ Lulus |
| U15 | sesi kedaluwarsa | tidak logout saat login gagal karena password salah | ✅ Lulus |

### 3.2 Pesan error (`src/utils/errors.ts`) — `__tests__/errors.test.ts` (5 test)

| No | Kelompok | Test | Hasil |
|---|---|---|---|
| U16 | errorText | menerjemahkan kode error backend sesuai bahasa aplikasi | ✅ Lulus |
| U17 | errorText | punya teks untuk timeout, jaringan putus, dan sesi kedaluwarsa di kedua bahasa | ✅ Lulus |
| U18 | errorText | menyusun pesan jarak check-in dari pesan server | ✅ Lulus |
| U19 | errorText | kode tak dikenal: pesan server di mode Indonesia, fallback di mode Inggris | ✅ Lulus |
| U20 | — | menampilkan pesan ramah untuk 429 rate limit | ✅ Lulus |

### 3.3 Logika domain di aplikasi (`src/utils/`) — `__tests__/logic.test.ts` (14 test)

| No | Kelompok | Test | Hasil |
|---|---|---|---|
| U21 | jarak Haversine (dipakai untuk check-in GPS) | jarak titik ke dirinya sendiri adalah nol | ✅ Lulus |
| U22 | jarak Haversine (dipakai untuk check-in GPS) | menghitung jarak dua pos Braga dengan benar | ✅ Lulus |
| U23 | jarak Haversine (dipakai untuk check-in GPS) | simetris: A ke B sama dengan B ke A | ✅ Lulus |
| U24 | jarak Haversine (dipakai untuk check-in GPS) | format meter di bawah 1 km dan kilometer di atasnya | ✅ Lulus |
| U25 | pembagian jarak, langkah, dan kalori per pos | pos pertama adalah titik mulai (nol) | ✅ Lulus |
| U26 | pembagian jarak, langkah, dan kalori per pos | jumlah semua potongan sama dengan total rute | ✅ Lulus |
| U27 | status tiket (mengikuti aturan backend) | tanggal kunjungan diambil dari visit_date | ✅ Lulus |
| U28 | status tiket (mengikuti aturan backend) | hari ini: bisa check-in | ✅ Lulus |
| U29 | status tiket (mengikuti aturan backend) | besok: belum berlaku | ✅ Lulus |
| U30 | status tiket (mengikuti aturan backend) | kemarin: kedaluwarsa | ✅ Lulus |
| U31 | status tiket (mengikuti aturan backend) | semua pos sudah dikunjungi: selesai | ✅ Lulus |
| U32 | format tampilan | rupiah memakai titik ribuan | ✅ Lulus |
| U33 | format tampilan | waktu relatif dalam dua bahasa | ✅ Lulus |
| U34 | format tampilan | toISODate memakai tanggal lokal, bukan UTC | ✅ Lulus |

### 3.4 Komponen UI (`src/components/ui.tsx`) — `__tests__/ui.test.tsx` (5 test)

| No | Kelompok | Test | Hasil |
|---|---|---|---|
| U35 | komponen UI | PillButton menjalankan onPress saat ditekan | ✅ Lulus |
| U36 | komponen UI | PillButton menampilkan loading dan tidak menampilkan label saat memproses | ✅ Lulus |
| U37 | komponen UI | Avatar tanpa foto menampilkan inisial nama | ✅ Lulus |
| U38 | komponen UI | Avatar dengan nama kosong menampilkan tanda tanya | ✅ Lulus |
| U39 | komponen UI | ProgressBar dirender tanpa error untuk nilai di luar 0-100 | ✅ Lulus |

## 4. Uji fungsional aplikasi

Dijalankan di APK release (atau Expo Go) yang terhubung ke server produksi. Kolom **Hasil** diisi saat pengujian di perangkat (12 Des 2026, terhubung ke server produksi). Uji yang belum dijalankan masih bertanda ☐.

| ID | Fitur | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| F01 | Daftar penjelajah | Daftar dengan nama, email baru, password ≥ 6 | Masuk ke tab Jelajah | ✅ Lulus |
| F02 | Daftar kurator | Pilih "Kurator lokal" lalu daftar | Masuk ke tab Beranda kurator | ✅ Lulus |
| F03 | Validasi form | Kirim form login kosong | Pesan "lengkapi kolom"; tidak ada request | ✅ Lulus |
| F04 | Login salah | Email benar, password salah | Pesan "Email atau kata sandi salah" | ✅ Lulus |
| F05 | Demo 1-klik | Tekan Demo pengguna / Demo kurator | Masuk dengan peran yang sesuai | ✅ Lulus |
| F06 | Sesi tersimpan | Tutup lalu buka aplikasi | Tetap masuk tanpa login ulang | ✅ Lulus |
| F07 | Logout | Profil → Keluar | Kembali ke layar awal; token terhapus | ✅ Lulus |
| F08 | Cari & filter | Ketik kata kunci, pilih tema | Daftar rute tersaring; pesan bila kosong | ✅ Lulus |
| F09 | Rute terdekat | Izinkan lokasi di Jelajah | Kartu "Rute di dekatmu" muncul | ✅ Lulus |
| F10 | Detail rute | Buka rute Braga | Fakta rute, cuaca, pos, kurator tampil | ✅ Lulus |
| F11 | Data Kel 1 & Kel 3 | Detail rute → tab Sekitar | Tempat sekitar & event budaya tampil dengan label sumber | ✅ Lulus |
| F12 | Data Kel 2 | Detail rute → tab Keamanan | Apotek/bahaya tampil; bila Kel 2 mati muncul label terputus, tidak crash | ⚠️ Sebagian: tidak crash, tapi saat Kel 2 mati bagian Apotek hanya disembunyikan (tanpa label terputus) |
| F13 | Harga dinamis | Pilih jam 07:00 lalu 10:00 | Harga 07:00 lebih murah 20% | ✅ Lulus |
| F14 | Beli tiket | Pilih tanggal & jam, bayar | Tiket muncul di tab Tiket (Aktif) | ✅ Lulus |
| F15 | Tanggal lampau | Pilih jam yang sudah lewat hari ini | Jam tidak bisa dipilih / ditolak dengan pesan | ✅ Lulus: tanggal hari ini nonaktif, muncul info "Semua jam hari ini sudah lewat" ([foto](screenshots/F15.jpg)) |
| F16 | Kurator tidak membeli | Login kurator, buka detail rute | Mode pratinjau, tanpa tombol beli | ✅ Lulus: banner "Mode kurator · pratinjau", tanpa tombol beli ([foto](screenshots/F16.jpg)) |
| F17 | Check-in di luar radius | Check-in dari lokasi jauh | Pesan jarak "Kamu masih … dari …" | ☐ |
| F18 | Check-in valid | Check-in di pos (atau mode simulasi) | Cerita & voucher terbuka | ☐ |
| F19 | Tiket kedaluwarsa | Buka tiket tanggal kemarin | Label Kedaluwarsa, tombol check-in disembunyikan | ☐ |
| F20 | Kurator buat rute | Rute saya → Buat rute (3 pos) | Rute baru muncul di Jelajah | ☐ |
| F21 | Kurator edit/nonaktif/hapus | Edit judul, nonaktifkan, hapus rute belum terjual | Berhasil; rute terjual tidak bisa dihapus | ☐ |
| F22 | Mode pesawat | Aktifkan mode pesawat, tarik untuk muat ulang | Pesan "Tidak bisa terhubung ke server", tidak crash | ✅ Lulus: "Rute gagal dimuat. Tidak bisa terhubung ke server" + tombol Coba lagi ([foto](screenshots/F22.jpg)) |
| F23 | Ganti bahasa | Profil → Bahasa → English | Teks & pesan error dalam bahasa Inggris | ☐ |
| F24 | Layar kecil | Buka di HP layar kecil / font besar | Teks tidak terpotong, tombol mudah ditekan | ✅ Lulus |

## 5. Uji integrasi API (server produksi)

Diambil 10 Desember 2026 pukul 08.38–08.40 WIB. Rekaman lengkap: [`bukti-integrasi.md`](bukti-integrasi.md).

| ID | Skenario | Request | Hasil yang diharapkan | Hasil aktual | Status |
|---|---|---|---|---|---|
| I01 | Harga memakai Open-Meteo & Kel 3 | `GET /trails/trail-braga-heritage/pricing?visit_time=07:00` | 200, `rain_risk` & `event_demand` terisi | 200; hujan 93%, event "Pasar Kuliner Sunda Cihapit" ×1,1; reschedule gratis | ✅ |
| I02 | Tempat sekitar dari Kel 1 | `GET /trails/trail-braga-heritage/nearby-places` | 200, daftar tempat | 200; 6 tempat (Museum Mandala Wangsit 272 m, …) | ✅ |
| I03 | Event & cerita dari Kel 3 | `GET /trails/trail-braga-heritage/cultural-context` | 200, event & cerita | 200; 5 event, 5 cerita | ✅ |
| I04 | Kel 2 sedang offline | `GET /trails/trail-braga-heritage/health-support` | Tetap 200 dengan `source: fallback` | 200; `source: fallback`, label "data bahaya tidak tersedia" | ✅ |
| I05 | Status server partner | GET langsung ke Kel 1, 2, 3 | — | Kel 1: 200 · Kel 2: 530 (Cloudflare 1033, offline) · Kel 3: 200 | ✅ |
| I06 | B2B dengan key valid | `GET /public/measured-trails?min_kcal=150&max_kcal=260` | 200 dengan data | 200; 9 rute | ✅ |
| I07 | B2B tanpa key | `GET /public/measured-trails` | 403 | 403 `MISSING_API_KEY` | ✅ |
| I08 | B2B key salah | `X-API-Key: salah` | 403 | 403 `INVALID_API_KEY` | ✅ |
| I09 | JWT tidak valid | `GET /users/me` dengan token palsu | 401 | 401 `INVALID_TOKEN` | ✅ |
| I10 | Rate limit | 40 request paralel | Sebagian ditolak 429 | 23× `429 RATE_LIMIT_EXCEEDED` (JSON) | ✅ |

## 6. Uji API backend (`test_api.py`) — 34/34 lulus

| ID | Skenario & hasil | Status |
|---|---|---|
| T01 | GET /health -> 200 | ✅ |
| T02 | Login penjelajah demo -> JWT, curator_id null | ✅ |
| T03 | Login kurator demo -> JWT, curator_id terisi | ✅ |
| T04 | Daftar dengan as_curator=true -> profil kurator dibuat | ✅ |
| T05 | GET /trails -> 20 rute | ✅ |
| T06 | Filter lokasi (Haversine) -> rute terdekat Braga di urutan pertama | ✅ |
| T07 | GET /trails/trail-braga-heritage -> 4 pos | ✅ |
| T08 | Harga = dasar + Rp5.000 x pos, off-peak -20% (subtotal 45000) | ✅ |
| T09 | Jam 10:00 bukan off-peak -> tanpa diskon | ✅ |
| T10 | Beli pass -> bagi hasil 70/15/15 = 25200/5400/5400 | ✅ |
| T11 | Tanggal kunjungan lampau ditolak -> VISIT_DATE_IN_PAST | ✅ |
| T12 | Akun kurator tidak bisa membeli -> CURATOR_CANNOT_BUY | ✅ |
| T13 | Check-in di luar radius -> CHECKIN_OUT_OF_RANGE | ✅ |
| T14 | Check-in tepat di pos -> cerita & voucher ROTIHERITAGE10 terbuka | ✅ |
| T15 | Pass untuk besok belum bisa dipakai -> PASS_NOT_YET_VALID | ✅ |
| T16 | Pass lewat tanggal kunjungan -> PASS_EXPIRED | ✅ |
| T17 | Riwayat trip -> 2 tiket, pass lewat tanggal berstatus EXPIRED | ✅ |
| T18 | Dasbor kurator -> 8 rute, 2 tiket, komisi Rp12150 | ✅ |
| T19 | Penjelajah membuka dasbor kurator -> NOT_A_CURATOR | ✅ |
| T20 | Kurator baru menerbitkan rute -> trail-c-287ecf | ✅ |
| T21 | Rute baru langsung bisa dibuka penjelajah | ✅ |
| T22 | Harga dasar > Rp25.000 atau < 3 pos ditolak -> 422 | ✅ |
| T23 | Penjelajah tidak bisa menerbitkan rute -> NOT_A_CURATOR | ✅ |
| T24 | PATCH /curator/me -> bio kurator diperbarui | ✅ |
| T25 | Edit rute yang belum terjual -> judul berubah & pos bertambah | ✅ |
| T26 | Edit rute kurator lain -> TRAIL_NOT_OWNED | ✅ |
| T27 | Setelah terjual: ubah pos -> TRAIL_STOPS_LOCKED, ubah teks & harga -> 200 | ✅ |
| T28 | Hapus rute yang sudah terjual -> TRAIL_HAS_PASSES | ✅ |
| T29 | Nonaktifkan -> hilang dari katalog, pembelian baru TRAIL_INACTIVE, detail tetap terbuka | ✅ |
| T30 | Aktifkan lagi -> kembali ke katalog | ✅ |
| T31 | Hapus rute yang belum terjual -> 204, rute hilang | ✅ |
| T32 | B2B destinations-nearby -> 14 titik | ✅ |
| T33 | B2B measured-trails -> 10 rute | ✅ |
| T34 | Error 401/403/404/422 memakai format {'error': {'code', 'message'}} | ✅ |

### 6.1 Core mode `remote` → integration-service

Integration-service dijalankan lokal (`127.0.0.1:8100`, `INTERNAL_KEY` uji) dan memanggil API partner sungguhan; core dijalankan dengan `INTEGRATION_MODE=remote`.

| ID | Skenario | Hasil |
|---|---|---|
| R01 | `test_api.py` dengan core mode `remote` | ✅ 34/34 |
| R02 | `GET /trails/trail-braga-heritage/pricing` | ✅ 200; cuaca Open-Meteo `live`; tidak ada event Kel 3 dalam radius 2 km sesuai kesepakatan → multiplier 1,0 |
| R03 | `nearby-places` (Kel 1) | ✅ 200, `live`, 6 tempat dalam 2,5 km |
| R04 | `cultural-context` (Kel 3) | ✅ 200, `live`, 5 event & 5 cerita |
| R05 | `health-support` (Kel 2, tanpa key di mesin uji) | ✅ 200, `fallback`; `/log` integration-service mencatat `401` dari Kel 2 tanpa retry |
| R06 | Integration-service dimatikan / `X-Internal-Key` salah | ✅ semua endpoint tetap 200 dengan `source: "fallback"`; pricing selesai ±2,8 detik (satu kali timeout per request) |

### 6.2 Partner mati dan container di-restart

Rute `trail-braga-heritage`; Kel 1, Kel 3, dan Open-Meteo diarahkan ke alamat yang tidak aktif.

| ID | Skenario | Hasil |
|---|---|---|
| P01 | Partner hidup | ✅ `live`: 5 event, 5 cerita, 6 tempat, cuaca |
| P02 | Partner mati, cache masih dalam TTL | ✅ `cache`: data sama tetap tampil |
| P03 | Partner mati, cache kedaluwarsa | ✅ `cache` + `stale: true`: data terakhir tetap tampil |
| P04 | Partner mati **dan** proses di-restart | ✅ `cache`: data terakhir dibaca dari `partner_cache.db` (sebelum perbaikan: `fallback`, daftar kosong) |

## 7. Bug yang ditemukan & diperbaiki

| No | Temuan | Penyebab | Perbaikan |
|---|---|---|---|
| 1 | Akun kurator masih bisa membeli tiket dan melihat menu penjelajah | Pembelian tidak memeriksa peran; satu set tab untuk semua akun | Backend menolak dengan `403 CURATOR_CANNOT_BUY`; aplikasi memakai tab kurator terpisah dan detail rute mode pratinjau |
| 2 | Login demo kurator gagal di server produksi | STB masih menjalankan branch lama dan seed lama | STB dipindah ke `main`, build ulang, seed ulang; alur update didokumentasikan di README |
| 3 | Backend gagal start (`NameError: NewWaypointRequest`) | Schema baru dipakai sebelum didefinisikan | Urutan kelas di `schemas/curator.py` diperbaiki |
| 4 | Foto rute tidak tampil di Android | Wikimedia menolak User-Agent `okhttp` (403) | Relay `GET /media/wikimedia/{path}` dengan User-Agent sah dan cache |
| 5 | Tombol "Buka kunci" terpotong | Tinggi kartu tetap | Tinggi kartu otomatis menyesuaikan isi |
| 6 | Teks profil kurator keluar layar | Badge & legenda bagi hasil dalam satu baris | Badge boleh turun baris; legenda satu baris per porsi |
| 7 | `test_api.py` lama gagal | Menguji rute Jakarta yang sudah dihapus | Skrip ditulis ulang untuk 20 rute Bandung (T01–T34) |
| 8 | Request ke server bisa menggantung tanpa batas | `fetch` tanpa timeout | Timeout 15 detik (`TIMEOUT`), 1× retry GET, pesan jelas (U10–U13) |
| 9 | Token kedaluwarsa membuat semua layar gagal diam-diam | Tidak ada penanganan 401 | Sesi dihapus otomatis dan kembali ke layar masuk (U14–U15) |
| 10 | Token login tersimpan tanpa enkripsi | Disimpan di AsyncStorage | Dipindah ke `expo-secure-store` dengan migrasi otomatis (U03–U04) |
| 11 | Mode `remote`: pricing butuh ±8 detik saat CT 101 mati | Cuaca, event, dan bahaya masing-masing menunggu timeout | Memo per request + satu panggilan `/v1/route-context` untuk ketiganya → ±2,8 detik (R06) |
| 12 | Data partner hilang setelah container di-restart saat partner mati | Cache hanya di memori | Cache juga disimpan ke `partner_cache.db` di volume data (P04) |

## 8. Catatan & risiko yang tersisa

- **Kel 2 (`coffee.stei.fun`)** sempat offline (Cloudflare 1033) lalu aktif kembali dan menjawab `401` tanpa key. Apotek & stok baru `live` setelah `KEL2_API_KEY` dari Kel 2 diisi di `.env` CT 101. Key sudah terpasang di `.env` CT 101 dan diterima Kel 2: pada 12 Des 2026 `/api/public/faskes`, `/stok-summary`, dan `/hazard-alerts` menjawab `200`, dan `health-support` produksi `live` dengan 5 apotek (lihat `docs/bukti-integrasi.md` §11).
- Endpoint Kel 1 `/api/places` kadang merespons 2–5 detik. Timeout integration-service 5 detik + retry 1×, hasil di-cache 6 jam, dan aplikasi punya jalur cadangan langsung ke Kel 1.
- Integration-service berjalan di Proxmox CT 101 sejak 11 Des 2026 dan core di STB memakai mode `remote` lewat Tailscale. Pada 12 Des 2026 keempat sumber data (Kel 1, Kel 2, Kel 3, Open-Meteo) menjawab `200`; container memakai 37,9 MiB dari batas 128 MiB, dan request ke API produksi tercatat di `GET /log` CT 101 satu detik kemudian. Bukti `/health`, `/log`, dan `docker stats`: `docs/bukti-integrasi.md` §11.
- **F12:** saat Kel 2 tidak mengirim data apotek, tab Keamanan menyembunyikan bagian Apotek tanpa label "terputus" (nomor darurat 112 tetap tampil, aplikasi tidak crash). Pengguna tidak diberi tahu bahwa data apotek sedang tidak tersedia.
- Lint masih melaporkan peringatan lama dari aturan React Compiler (`set-state-in-effect`); tidak memengaruhi fungsi dan tidak ada temuan baru dari perubahan terakhir.
