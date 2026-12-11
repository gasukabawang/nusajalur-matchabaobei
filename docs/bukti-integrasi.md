# Bukti Pemanggilan API — NusaJalur

Rekaman pemanggilan ke server produksi `https://matchabaobei.stei.fun/api/v1` dan ke server kelompok partner, diambil pada **2026-12-10 08:38:53 WIB**.
Respons dipotong agar ringkas; field `source` menunjukkan asal data partner: `live` (baru diambil), `cache` (diambil dari partner dalam masa TTL), atau `fallback` (partner tidak dapat dihubungi).

| Bagian | Yang dibuktikan |
|---|---|
| 1–4 | NusaJalur memakai data **Open-Meteo, Kel 1, Kel 2, Kel 3** dalam fitur (harga, tempat sekitar, event, kesehatan) |
| 5 | Status langsung server partner saat rekaman: Kel 1 & Kel 3 aktif, **Kel 2 offline** |
| 4 & 5 | Saat Kel 2 offline, NusaJalur tetap menjawab `200` dengan `source: fallback` (tidak crash) |
| 6–9 | Autentikasi: API key B2B valid/tidak ada/salah, dan JWT tidak valid |
| 10 | Rate limit gateway mengembalikan `429` berformat JSON |
| 11 | **Integration-service berjalan di Proxmox CT 101 (di luar STB)**: `/health`, `/log`, dan `docker stats` diambil langsung di CT 101 setelah STB dipindah ke mode `remote` |

## 1. Harga dinamis (Open-Meteo + Kel 3)

`2026-12-10 08:38:59 WIB | GET /api/v1/trails/trail-braga-heritage/pricing?visit_time=07:00 -> HTTP 200 (2.81s)`

```json
{
 "final_price_idr": 36000,
 "pricing_rule": "Off-peak morning (05:00 - 08:30) discount 20%",
 "rain_risk": {
  "probability": 93,
  "level": "high",
  "source": "cache"
 },
 "event_demand": {
  "event_id": "evt_demo05",
  "event_name": "Pasar Kuliner Sunda Cihapit",
  "expected_attendance": 1500,
  "multiplier": 1.1,
  "source": "cache"
 },
 "hazard_active": false,
 "reschedule_free": true
}
```

## 2. Tempat sekitar (Kel 1)

`2026-12-10 08:39:00 WIB | GET /api/v1/trails/trail-braga-heritage/nearby-places -> HTTP 200 (1.13s)`

```json
{
 "source": "cache",
 "jumlah": 6,
 "contoh": [
  {
   "name": "Museum Mandala Wangsit Siliwangi",
   "category": "museum",
   "distance_m": 272.0,
   "opens": "08:00",
   "closes": "14:30"
  },
  {
   "name": "Gedung Indonesia Menggugat",
   "category": "sejarah",
   "distance_m": 454.0,
   "opens": "08:00",
   "closes": "16:00"
  },
  {
   "name": "Taman Balai Kota Bandung",
   "category": "taman",
   "distance_m": 590.0,
   "opens": "00:00",
   "closes": "23:59"
  },
  {
   "name": "Masjid Raya Bandung",
   "category": "religi",
   "distance_m": 601.0,
   "opens": "05:00",
   "closes": "22:00"
  }
 ]
}
```

## 3. Event & cerita budaya (Kel 3)

`2026-12-10 08:39:02 WIB | GET /api/v1/trails/trail-braga-heritage/cultural-context -> HTTP 200 (1.73s)`

```json
{
 "source": "cache",
 "jumlah_event": 5,
 "contoh_event": [
  {
   "name": "Pasar Kuliner Sunda Cihapit",
   "start_date": "2026-12-09",
   "location_name": "Pasar Cihapit",
   "expected_attendance": 1500
  },
  {
   "name": "Braga Malam Budaya",
   "start_date": "2026-12-12",
   "location_name": "Jalan Braga",
   "expected_attendance": 8000
  },
  {
   "name": "Gelar Tari Jaipongan",
   "start_date": "2026-12-17",
   "location_name": "Gedung Kesenian Rumentang Siang",
   "expected_attendance": 350
  }
 ],
 "jumlah_cerita": 5
}
```

## 4. Kesehatan & bahaya (Kel 2)

`2026-12-10 08:39:05 WIB | GET /api/v1/trails/trail-braga-heritage/health-support -> HTTP 200 (2.81s)`

```json
{
 "trail_id": "trail-braga-heritage",
 "district_code": null,
 "pharmacies": [],
 "hazard_alerts": [],
 "hazard_label": "data bahaya tidak tersedia",
 "source": "fallback",
 "stale": false
}
```

## 5. Status langsung server partner

`2026-12-10 08:39:07 WIB | Kel 1 /api/places -> HTTP 200 (1.98s)`

```text
2026-12-10 08:39:07 WIB | Kel 2 /api/faskes -> HTTP 530 (0.5s) error code: 1033
2026-12-10 08:39:08 WIB | Kel 3 /api/events -> HTTP 200 (0.65s)
```

## 6. B2B dengan API key valid

`2026-12-10 08:39:10 WIB | GET /api/v1/public/measured-trails?min_kcal=150&max_kcal=260 -> HTTP 200 (1.57s)`

```json
{
 "total_trails": 9,
 "filter_min_kcal": 150,
 "filter_max_kcal": 260,
 "trails": [
  {
   "trail_id": "trail-pusdai-cihaurgeulis",
   "title": "Monumen Perjuangan, Pusdai & Kuliner Cihaurgeulis",
   "theme": "sejarah",
   "description": "Dari monumen perjuangan rakyat Jawa Barat dan masjid Pusdai, menuju pusat kuliner malam Cihaurgeulis dan Lapangan Supratman.",
   "city": "Bandung",
   "district_code": null,
   "distance_km": 3.0,
   "est_duration_min": 65,
   "est_steps": 4000,
   "est_kcal": 200,
   "difficulty": "Sedang",
   "waypoints_count": 4,
   "target_health_metric": "Walking fitness, calorie burn, and cultural discovery"
  },
  {
   "trail_id": "trail-setiabudi-isola",
   "title": "Art Deco di Bukit: Villa Isola & Bumi Sangkuriang",
   "theme": "arsitektur",
   "description": "Menyusuri Bandung utara yang sejuk, dari Villa Isola karya Wolff Schoemaker hingga taman villa Bumi Sangkuriang.",
   "city": "Bandung",
   "district_code": null,
   "distance_km": 2.6,
   "est_duration_min": 55,
   "est_steps": 3450,
   "est_kcal": 170,
   "difficulty": "Sedang",
   "waypoints_count": 3,
   "target_health_metric": "Walking fitness, calorie burn, and cultural discovery"
  },
  {
   "trail_id": "trail-taman-saparua",
   "title": "Hijau Kota: Taman Lalu Lintas hingga Saparua",
   "theme": "alam",
   "description": "Rangkaian taman kota yang teduh, dari taman edukasi lalu lintas
```

## 7. B2B tanpa API key

`2026-12-10 08:39:12 WIB | GET /api/v1/public/measured-trails -> HTTP 403 (2.56s)`

```json
{
 "error": {
  "code": "MISSING_API_KEY",
  "message": "Header 'X-API-Key' diperlukan untuk mengakses endpoint publik B2B ini."
 }
}
```

## 8. B2B dengan API key salah

`2026-12-10 08:39:13 WIB | GET /api/v1/public/measured-trails -> HTTP 403 (0.62s)`

```json
{
 "error": {
  "code": "INVALID_API_KEY",
  "message": "X-API-Key tidak valid atau tidak memiliki izin akses."
 }
}
```

## 9. Endpoint JWT dengan token tidak valid

`2026-12-10 08:39:14 WIB | GET /api/v1/users/me -> HTTP 401 (1.3s)`

```json
{
 "error": {
  "code": "INVALID_TOKEN",
  "message": "Token JWT tidak valid atau telah kedaluwarsa."
 }
}
```

## 10. Rate limit gateway (40 request paralel)

`2026-12-10 08:40:28 WIB | GET /api/v1/trails?theme=heritage x40`

```text
rekap kode: {401: 17, 429: 23}
contoh respons 429: {"error":{"code":"RATE_LIMIT_EXCEEDED","message":"Batas permintaan terlampaui (maksimum 60 req/menit). Silakan coba beberapa saat lagi."}}
```

## 11. Integration-service di Proxmox CT 101 (di luar STB)

Diambil di console CT 101 (LXC `backupsherry`) pada **2026-12-11 18:02:17 WIB**, setelah core-service di STB dipindah ke `INTEGRATION_MODE=remote` dan terhubung ke CT 101 lewat Tailscale. Sebelumnya empat request dikirim ke API produksi (`health-support`, `cultural-context`, `nearby-places`, `pricing`) pukul 17:36 WIB; panggilan partner yang tercatat di `/log` pada jam itu berasal dari request tersebut (STB → CT 101 → partner).

### 11.1 `GET /health`

```json
{
 "status": "ok",
 "service": "NusaJalur Integration Service",
 "version": "1.0.0",
 "uptime_s": 3092,
 "internal_key_configured": true,
 "partner_keys_configured": {"kel1": true, "kel2": true, "kel3": false},
 "last_call": {
  "kel2": {"at": "2026-12-11T10:36:21+00:00", "status": 530, "outcome": "error"},
  "kel3": {"at": "2026-12-11T10:36:21+00:00", "status": 530, "outcome": "error"},
  "open-meteo": {"at": "2026-12-11T10:36:20+00:00", "status": 200, "outcome": "ok"}
 },
 "time": "2026-12-11T11:02:17+00:00"
}
```

- `kel2: true`: `KEL2_API_KEY` dari Kel 2 sudah terpasang, hanya di `.env` CT 101. `kel3: false` karena endpoint Kel 3 yang dipakai bersifat publik.
- Kel 1 tidak muncul di `last_call` sejak container start karena data tempat masih dilayani dari cache disk (TTL 6 jam).

### 11.2 `GET /log?limit=12` (header `X-Internal-Key`)

Waktu dalam UTC (10:36 UTC = 17:36 WIB). Field `params` dihilangkan agar ringkas.

```text
10:36:21  kel2        GET coffee.stei.fun/api/public/hazard-alerts   530   39 ms  attempt 2  error
10:36:21  kel3        GET ciciclaypot.stei.fun/api/events            530   25 ms  attempt 2  error
10:36:20  kel2        GET coffee.stei.fun/api/public/hazard-alerts   530   41 ms  attempt 1  retry
10:36:20  kel3        GET ciciclaypot.stei.fun/api/events            530   26 ms  attempt 1  retry
10:36:20  open-meteo  GET api.open-meteo.com/v1/forecast             200  685 ms  attempt 1  ok
10:36:18  kel3        GET ciciclaypot.stei.fun/api/stories/nearby    530   36 ms  attempt 2  error
10:36:18  kel3        GET ciciclaypot.stei.fun/api/events            530   37 ms  attempt 2  error
10:36:18  kel3        GET ciciclaypot.stei.fun/api/stories/nearby    530  101 ms  attempt 1  retry
10:36:18  kel3        GET ciciclaypot.stei.fun/api/events            530  101 ms  attempt 1  retry
10:36:17  kel2        GET coffee.stei.fun/api/public/faskes          530   35 ms  attempt 2  error
10:36:17  kel2        GET coffee.stei.fun/api/public/hazard-alerts   530   38 ms  attempt 2  error
10:36:16  kel2        GET coffee.stei.fun/api/public/faskes          530  140 ms  attempt 1  retry
```

Saat rekaman, server Kel 2 dan Kel 3 sedang offline (Cloudflare `530`, error 1033; dicek juga langsung dari luar pada hari yang sama). Log menunjukkan ketahanan integration-service: setiap kegagalan `5xx` diulang tepat satu kali (`attempt 2`), lalu dicatat sebagai `error`, dan API produksi tetap menjawab `200` dengan `source: "fallback"` (tidak crash).

### 11.3 `docker stats --no-stream` dan `docker compose ps`

```text
NAME                               CPU %   MEM USAGE / LIMIT    MEM %    NET I/O           BLOCK I/O        PIDS
matchabaobei-integration-service   0.11%   52.84MiB / 128MiB    41.28%   76.5kB / 73.8kB   88.2MB / 81.9kB  6

NAME                               IMAGE                                 STATUS                  PORTS
matchabaobei-integration-service   nusajalur-integration:matchabaobei   Up 51 minutes (healthy)  0.0.0.0:8100->8100/tcp
```

Container berjalan dengan batas `mem_limit 128m` dan `cpus 0.5`, `restart: unless-stopped`, port 8100, terjangkau STB lewat IP Tailscale CT 101 (`100.x.y.z`).

## Catatan pengambilan data

- Semua request ke NusaJalur memakai akun demo `demo@nusajalur.id` (JWT) atau API key uji `nj_live_matchabaobei_tst2026_secret_key`.
- Log server mencatat setiap panggilan ke partner beserta status dan latensinya, mis. `Partner GET https://coffee.stei.fun/api/faskes failed (...)`; lihat dengan `docker compose logs core-service | grep Partner` di STB.
- Bagian 10 mengirim 40 request paralel tanpa token: 17 lolos rate limit (lalu ditolak `401` karena tanpa token), 23 ditolak gateway dengan `429`.
