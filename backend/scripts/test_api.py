"""
Uji end-to-end endpoint & invariant domain NusaJalur.

Jalankan pada database sementara (tes ini membuat akun, tiket, dan rute baru):

    DATABASE_URL=sqlite:///./data/test.db python scripts/seed.py
    DATABASE_URL=sqlite:///./data/test.db python scripts/test_api.py

Panggilan ke API kelompok lain (cuaca, event, bahaya) tetap berjalan; bila tidak terjangkau,
backend memakai nilai cadangan sehingga tes tidak bergantung pada partner.
"""
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi.testclient import TestClient

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app.main import app  # noqa: E402
from app.domain.models import Pass  # noqa: E402
from app.infrastructure.database import SessionLocal  # noqa: E402

WIB = timezone(timedelta(hours=7))
B2B_KEY = "nj_live_matchabaobei_tst2026_secret_key"
TRAIL_ID = "trail-braga-heritage"
results = []


def ok(tag: str, text: str):
    results.append(tag)
    print(f"[PASS] {tag} {text}")


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def error_code(res) -> str:
    return res.json()["error"]["code"]


def test_suite():
    client = TestClient(app)
    today = datetime.now(WIB).date()
    tomorrow = today + timedelta(days=1)
    print("=== MULAI PENGUJIAN NUSAJALUR ===\n")

    # ---------------------------------------------------------------- Akun
    res = client.get("/api/v1/health")
    assert res.status_code == 200 and res.json() == {"status": "ok"}
    ok("T01", "GET /health -> 200")

    res = client.post("/api/v1/auth/login", json={"email": "demo@nusajalur.id", "password": "demo1234"})
    assert res.status_code == 200 and res.json()["user"]["curator_id"] is None
    user = bearer(res.json()["access_token"])
    ok("T02", "Login penjelajah demo -> JWT, curator_id null")

    res = client.post("/api/v1/auth/login", json={"email": "kurator@nusajalur.id", "password": "kurator1234"})
    assert res.status_code == 200 and res.json()["user"]["curator_id"] == "cur-ridwan-heritage"
    curator = bearer(res.json()["access_token"])
    ok("T03", "Login kurator demo -> JWT, curator_id terisi")

    email = f"kurator-{uuid.uuid4().hex[:8]}@test.id"
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "rahasia123", "full_name": "Kurator Uji", "as_curator": True},
    )
    assert res.status_code == 201 and res.json()["user"]["curator_id"]
    new_curator = bearer(res.json()["access_token"])
    ok("T04", "Daftar dengan as_curator=true -> profil kurator dibuat")

    # ---------------------------------------------------------------- Katalog & harga
    res = client.get("/api/v1/trails", headers=user)
    assert res.status_code == 200 and res.json()["total"] >= 20
    ok("T05", f"GET /trails -> {res.json()['total']} rute")

    res = client.get(f"/api/v1/trails?city=Bandung&lat=-6.921132&lon=107.609653", headers=user)
    nearest = res.json()["trails"][0]
    assert nearest["id"] == TRAIL_ID and nearest["distance_from_user_km"] < 0.1
    ok("T06", "Filter lokasi (Haversine) -> rute terdekat Braga di urutan pertama")

    res = client.get(f"/api/v1/trails/{TRAIL_ID}", headers=user)
    detail = res.json()
    n = len(detail["waypoints"])
    assert res.status_code == 200 and n == 4
    ok("T07", f"GET /trails/{TRAIL_ID} -> {n} pos")

    res = client.get(f"/api/v1/trails/{TRAIL_ID}/pricing?visit_time=07:00", headers=user)
    p = res.json()
    assert p["subtotal_idr"] == detail["price_idr"] + 5000 * n
    assert p["is_off_peak"] and p["discount_percentage"] == 20
    assert p["discount_amount_idr"] == p["subtotal_idr"] * 20 // 100
    ok("T08", f"Harga = dasar + Rp5.000 x pos, off-peak -20% (subtotal {p['subtotal_idr']})")

    res = client.get(f"/api/v1/trails/{TRAIL_ID}/pricing?visit_time=10:00", headers=user)
    assert res.json()["is_off_peak"] is False and res.json()["discount_percentage"] == 0
    ok("T09", "Jam 10:00 bukan off-peak -> tanpa diskon")

    # ---------------------------------------------------------------- Pass
    res = client.post("/api/v1/passes", headers=user, json={"trail_id": TRAIL_ID, "visit_time": "07:30"})
    assert res.status_code == 201
    today_pass = res.json()
    a = today_pass["allocation"]
    assert a["umkm_allocation_idr"] + a["curator_allocation_idr"] + a["platform_fee_idr"] == a["total_price_idr"]
    assert a["umkm_allocation_idr"] == round(a["total_price_idr"] * 0.70)
    ok("T10", f"Beli pass -> bagi hasil 70/15/15 = {a['umkm_allocation_idr']}/{a['curator_allocation_idr']}/{a['platform_fee_idr']}")

    res = client.post(
        "/api/v1/passes", headers=user,
        json={"trail_id": TRAIL_ID, "visit_date": (today - timedelta(days=1)).isoformat(), "visit_time": "09:00"},
    )
    assert res.status_code == 400 and error_code(res) == "VISIT_DATE_IN_PAST"
    ok("T11", "Tanggal kunjungan lampau ditolak -> VISIT_DATE_IN_PAST")

    res = client.post("/api/v1/passes", headers=curator, json={"trail_id": TRAIL_ID, "visit_time": "09:00"})
    assert res.status_code == 403 and error_code(res) == "CURATOR_CANNOT_BUY"
    ok("T12", "Akun kurator tidak bisa membeli -> CURATOR_CANNOT_BUY")

    # ---------------------------------------------------------------- Check-in (Proof-of-Visit)
    pid = today_pass["id"]
    res = client.post(f"/api/v1/passes/{pid}/checkins", headers=user,
                      json={"waypoint_id": "wp-braga-01", "user_lat": -6.2088, "user_lon": 106.8456})
    assert res.status_code == 400 and error_code(res) == "CHECKIN_OUT_OF_RANGE"
    ok("T13", "Check-in di luar radius -> CHECKIN_OUT_OF_RANGE")

    wp = detail["waypoints"][0]
    res = client.post(f"/api/v1/passes/{pid}/checkins", headers=user,
                      json={"waypoint_id": wp["id"], "user_lat": wp["lat"], "user_lon": wp["lon"]})
    c = res.json()
    assert res.status_code == 200 and c["is_valid"] and c["story_text"] and c["voucher_code"]
    ok("T14", f"Check-in tepat di pos -> cerita & voucher {c['voucher_code']} terbuka")

    res = client.post("/api/v1/passes", headers=user,
                      json={"trail_id": TRAIL_ID, "visit_date": tomorrow.isoformat(), "visit_time": "09:00"})
    future_id = res.json()["id"]
    res = client.post(f"/api/v1/passes/{future_id}/checkins", headers=user,
                      json={"waypoint_id": wp["id"], "user_lat": wp["lat"], "user_lon": wp["lon"]})
    assert res.status_code == 400 and error_code(res) == "PASS_NOT_YET_VALID"
    ok("T15", "Pass untuk besok belum bisa dipakai -> PASS_NOT_YET_VALID")

    # Mundurkan tanggal kunjungan pass tadi ke kemarin untuk menguji kedaluwarsa.
    db = SessionLocal()
    try:
        row = db.query(Pass).filter(Pass.id == future_id).first()
        row.visit_date = datetime.combine(today - timedelta(days=1), datetime.min.time())
        db.commit()
    finally:
        db.close()
    res = client.post(f"/api/v1/passes/{future_id}/checkins", headers=user,
                      json={"waypoint_id": wp["id"], "user_lat": wp["lat"], "user_lon": wp["lon"]})
    assert res.status_code == 400 and error_code(res) == "PASS_EXPIRED"
    ok("T16", "Pass lewat tanggal kunjungan -> PASS_EXPIRED")

    res = client.get("/api/v1/users/me/trips", headers=user)
    trips = res.json()
    assert res.status_code == 200 and trips["total_passes_purchased"] >= 2
    statuses = {p["id"]: p["status"] for p in trips["passes"]}
    assert statuses[future_id] == "EXPIRED", statuses[future_id]
    ok("T17", f"Riwayat trip -> {trips['total_passes_purchased']} tiket, pass lewat tanggal berstatus EXPIRED")

    # ---------------------------------------------------------------- Trail Composer (kurator)
    res = client.get("/api/v1/curator/me", headers=curator)
    d = res.json()
    assert res.status_code == 200 and d["trails_count"] >= 1 and d["passes_sold"] >= 2
    assert d["commission_idr"] >= a["curator_allocation_idr"] and d["recent_activity"]
    ok("T18", f"Dasbor kurator -> {d['trails_count']} rute, {d['passes_sold']} tiket, komisi Rp{d['commission_idr']}")

    res = client.get("/api/v1/curator/me", headers=user)
    assert res.status_code == 403 and error_code(res) == "NOT_A_CURATOR"
    ok("T19", "Penjelajah membuka dasbor kurator -> NOT_A_CURATOR")

    stops = [
        {"name": f"Pos Uji {i}", "category": "heritage", "description": "Deskripsi pos uji coba.",
         "lat": -6.9175 - i * 0.001, "lon": 107.6000, "radius_m": 50,
         "story_text": "Cerita sejarah singkat untuk pos uji coba ini.", "umkm_name": f"UMKM Uji {i}",
         "promo_teaser": "Diskon 10%", "voucher_desc": "Diskon 10% untuk semua menu."}
        for i in range(3)
    ]
    payload = {"title": "Rute Uji Otomatis", "theme": "heritage",
               "description": "Rute contoh yang dibuat oleh skrip pengujian.",
               "distance_km": 1.2, "est_duration_min": 30, "est_kcal": 80, "price_idr": 18000, "waypoints": stops}
    res = client.post("/api/v1/curator/trails", headers=new_curator, json=payload)
    assert res.status_code == 201 and res.json()["id"].startswith("trail-c-")
    new_id = res.json()["id"]
    assert len(res.json()["waypoints"]) == 3
    ok("T20", f"Kurator baru menerbitkan rute -> {new_id}")

    res = client.get(f"/api/v1/trails/{new_id}", headers=user)
    assert res.status_code == 200
    ok("T21", "Rute baru langsung bisa dibuka penjelajah")

    bad = dict(payload, price_idr=30000)
    res = client.post("/api/v1/curator/trails", headers=new_curator, json=bad)
    assert res.status_code == 422
    bad = dict(payload, waypoints=stops[:2])
    res = client.post("/api/v1/curator/trails", headers=new_curator, json=bad)
    assert res.status_code == 422
    ok("T22", "Harga dasar > Rp25.000 atau < 3 pos ditolak -> 422")

    res = client.post("/api/v1/curator/trails", headers=user, json=payload)
    assert res.status_code == 403 and error_code(res) == "NOT_A_CURATOR"
    ok("T23", "Penjelajah tidak bisa menerbitkan rute -> NOT_A_CURATOR")

    res = client.patch("/api/v1/curator/me", headers=new_curator, json={"bio": "Pemandu jalan kaki kota Bandung."})
    assert res.status_code == 200 and res.json()["bio"] == "Pemandu jalan kaki kota Bandung."
    ok("T24", "PATCH /curator/me -> bio kurator diperbarui")

    # ---------------------------------------------------------------- Kelola rute (edit / nonaktif / hapus)
    res = client.get(f"/api/v1/curator/trails/{new_id}", headers=new_curator)
    assert res.status_code == 200 and res.json()["stops_locked"] is False and res.json()["waypoints"][0]["story_text"]
    extra = dict(stops[0], name="Pos Uji Tambahan", lat=-6.9215)
    res = client.put(f"/api/v1/curator/trails/{new_id}", headers=new_curator,
                     json=dict(payload, title="Rute Uji Otomatis v2", waypoints=stops + [extra]))
    assert res.status_code == 200 and res.json()["title"] == "Rute Uji Otomatis v2" and len(res.json()["waypoints"]) == 4
    ok("T25", "Edit rute yang belum terjual -> judul berubah & pos bertambah")

    res = client.put(f"/api/v1/curator/trails/{TRAIL_ID}", headers=new_curator, json=payload)
    assert res.status_code == 403 and error_code(res) == "TRAIL_NOT_OWNED"
    ok("T26", "Edit rute kurator lain -> TRAIL_NOT_OWNED")

    res = client.post("/api/v1/passes", headers=user, json={"trail_id": new_id, "visit_time": "09:00"})
    assert res.status_code == 201
    res = client.put(f"/api/v1/curator/trails/{new_id}", headers=new_curator, json=dict(payload, waypoints=stops))
    assert res.status_code == 409 and error_code(res) == "TRAIL_STOPS_LOCKED"
    texts = [dict(s) for s in stops + [extra]]
    texts[0]["story_text"] = "Cerita yang sudah diperbaiki oleh kurator setelah tiket terjual."
    res = client.put(f"/api/v1/curator/trails/{new_id}", headers=new_curator,
                     json=dict(payload, price_idr=20000, waypoints=texts))
    assert res.status_code == 200 and res.json()["price_idr"] == 20000
    ok("T27", "Setelah terjual: ubah pos -> TRAIL_STOPS_LOCKED, ubah teks & harga -> 200")

    res = client.delete(f"/api/v1/curator/trails/{new_id}", headers=new_curator)
    assert res.status_code == 409 and error_code(res) == "TRAIL_HAS_PASSES"
    ok("T28", "Hapus rute yang sudah terjual -> TRAIL_HAS_PASSES")

    res = client.patch(f"/api/v1/curator/trails/{new_id}/status", headers=new_curator, json={"status": "ARCHIVED"})
    assert res.status_code == 200 and res.json()["status"] == "ARCHIVED"
    listed = [x["id"] for x in client.get("/api/v1/trails", headers=user).json()["trails"]]
    assert new_id not in listed
    res = client.post("/api/v1/passes", headers=user, json={"trail_id": new_id, "visit_time": "09:00"})
    assert res.status_code == 400 and error_code(res) == "TRAIL_INACTIVE"
    assert client.get(f"/api/v1/trails/{new_id}", headers=user).json()["status"] == "ARCHIVED"
    ok("T29", "Nonaktifkan -> hilang dari katalog, pembelian baru TRAIL_INACTIVE, detail tetap terbuka")

    res = client.patch(f"/api/v1/curator/trails/{new_id}/status", headers=new_curator, json={"status": "ACTIVE"})
    assert res.json()["status"] == "ACTIVE"
    assert new_id in [x["id"] for x in client.get("/api/v1/trails", headers=user).json()["trails"]]
    ok("T30", "Aktifkan lagi -> kembali ke katalog")

    draft = client.post("/api/v1/curator/trails", headers=new_curator, json=payload).json()["id"]
    res = client.delete(f"/api/v1/curator/trails/{draft}", headers=new_curator)
    assert res.status_code == 204
    assert client.get(f"/api/v1/trails/{draft}", headers=user).status_code == 404
    ok("T31", "Hapus rute yang belum terjual -> 204, rute hilang")

    # ---------------------------------------------------------------- B2B (X-API-Key)
    res = client.get("/api/v1/public/destinations-nearby?lat=-6.9211&lon=107.6096&radius_m=1000",
                     headers={"X-API-Key": B2B_KEY})
    assert res.status_code == 200 and res.json()["total_found"] > 0
    ok("T32", f"B2B destinations-nearby -> {res.json()['total_found']} titik")

    res = client.get("/api/v1/public/measured-trails?min_kcal=150&max_kcal=350", headers={"X-API-Key": B2B_KEY})
    assert res.status_code == 200 and res.json()["total_trails"] > 0
    ok("T33", f"B2B measured-trails -> {res.json()['total_trails']} rute")

    # ---------------------------------------------------------------- Format error
    res = client.get("/api/v1/trails")
    assert res.status_code == 401 and error_code(res) == "MISSING_TOKEN"
    res = client.get("/api/v1/public/destinations-nearby?lat=-6.9&lon=107.6", headers={"X-API-Key": "salah"})
    assert res.status_code == 403 and error_code(res) == "INVALID_API_KEY"
    res = client.get("/api/v1/trails/trail-tidak-ada", headers=user)
    assert res.status_code == 404 and error_code(res) == "TRAIL_NOT_FOUND"
    res = client.post("/api/v1/auth/register", json={"email": "bukan-email", "password": "123"})
    assert res.status_code == 422 and error_code(res) == "VALIDATION_ERROR"
    ok("T34", "Error 401/403/404/422 memakai format {'error': {'code', 'message'}}")

    print(f"\n=== {len(results)}/{len(results)} TES BERHASIL ===")


if __name__ == "__main__":
    test_suite()
