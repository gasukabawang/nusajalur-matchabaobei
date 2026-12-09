from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field

from app.domain.schemas.trail import CuratorProfile


class CuratorTrailSummary(BaseModel):
    id: str
    title: str
    theme: str
    status: str = Field("ACTIVE", description="Rute langsung aktif dan tampil di katalog")
    waypoint_count: int
    price_idr: int
    est_kcal: int
    distance_km: float
    passes_sold: int
    completed: int = Field(0, description="Tiket yang rutenya sudah diselesaikan penjelajah")
    checkins: int
    commission_idr: int = Field(..., description="Total alokasi 15% kurator dari tiket rute ini")


class CuratorActivity(BaseModel):
    kind: str = Field(..., description="SALE (tiket terjual) atau CHECKIN (penjelajah tiba di pos)")
    at: datetime
    trail_id: str
    trail_title: str
    waypoint_name: Optional[str] = None
    amount_idr: Optional[int] = Field(None, description="Komisi kurator dari tiket ini (khusus SALE)")


class CuratorDashboardResponse(BaseModel):
    curator: CuratorProfile
    trails_count: int
    passes_sold: int
    completed: int = 0
    walkers: int = Field(0, description="Jumlah penjelajah unik yang membeli tiket rute kurator")
    checkins: int
    commission_idr: int = Field(..., description="Total alokasi 15% kurator dari semua tiket")
    commission_month_idr: int = Field(0, description="Komisi dari tiket yang dibeli bulan ini (WIB)")
    trails: List[CuratorTrailSummary]
    recent_activity: List[CuratorActivity] = []


class CuratorProfileUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=255)
    bio: Optional[str] = Field(None, min_length=10, max_length=300)


class NewWaypointRequest(BaseModel):
    name: str = Field(..., min_length=3, max_length=255, example="Klenteng Satya Budhi")
    category: str = Field("heritage", example="heritage", description="heritage, kuliner, alam, edukasi")
    description: str = Field(..., min_length=10, example="Klenteng tertua di Bandung, berdiri sejak 1885.")
    lat: float = Field(..., ge=-7.10, le=-6.70, example=-6.917977, description="Harus di wilayah Bandung Raya")
    lon: float = Field(..., ge=107.40, le=107.85, example=107.593139, description="Harus di wilayah Bandung Raya")
    radius_m: int = Field(50, ge=20, le=150)
    story_text: str = Field(..., min_length=20, description="Cerita yang terbuka saat check-in")
    umkm_name: str = Field(..., min_length=2, max_length=255, example="Ronde Jahe Alkateri")
    promo_teaser: str = Field(..., min_length=3, max_length=255, example="Diskon 15% Ronde Jahe")
    voucher_desc: str = Field(..., min_length=5, example="Diskon 15% untuk semangkuk ronde jahe hangat.")


class NewTrailRequest(BaseModel):
    title: str = Field(..., min_length=5, max_length=255, example="Jejak Kuliner & Arsitektur Pecinan Cibadak")
    theme: str = Field(..., example="kuliner", description="heritage, kuliner, arsitektur, alam, sejarah")
    description: str = Field(..., min_length=20)
    district_code: Optional[str] = Field(None, example="32.73.06")
    distance_km: float = Field(..., gt=0, le=15, example=2.8)
    est_duration_min: int = Field(..., gt=0, le=480, example=75)
    est_kcal: int = Field(..., gt=0, le=2000, example=165)
    price_idr: int = Field(..., ge=15000, le=25000, example=18000, description="Harga dasar pass (Rp15.000–Rp25.000)")
    waypoints: List[NewWaypointRequest] = Field(..., min_length=3, max_length=10)


class CuratorTrailEditResponse(BaseModel):
    """Everything the edit form needs, including the on-site story and voucher text."""
    id: str
    status: str
    passes_sold: int
    stops_locked: bool = Field(..., description="True bila tiket sudah terjual: jumlah pos, koordinat, dan radius tidak bisa diubah")
    title: str
    theme: str
    description: str
    district_code: Optional[str] = None
    distance_km: float
    est_duration_min: int
    est_kcal: int
    price_idr: int
    waypoints: List[NewWaypointRequest]


class TrailStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(ACTIVE|ARCHIVED)$", example="ARCHIVED")
