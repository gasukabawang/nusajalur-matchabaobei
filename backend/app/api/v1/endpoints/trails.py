from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.application.trail_service import TrailService
from app.application.pricing_service import PricingService
from app.application.remote_integration_service import get_integration_service
from app.core.exceptions import NotFoundException
from app.domain.models import User
from app.domain.schemas.trail import (
    TrailsListResponse,
    TrailDetailResponse,
)
from app.domain.schemas.pricing import TrailPricingResponse
from app.domain.schemas.integration import (
    CulturalContextResponse,
    HealthSupportResponse,
    NearbyPlacesResponse,
)
from app.infrastructure.database import get_db
from app.infrastructure.repositories.trail_repo import TrailRepository

router = APIRouter(prefix="/trails", tags=["Trails & Routes"])


@router.get(
    "",
    response_model=TrailsListResponse,
    summary="Daftar Rute Jalan Kaki Budaya & Kebugaran",
)
def get_trails(
    theme: Optional[str] = Query(None, description="Filter tema (e.g. heritage, kuliner, arsitektur, alam)"),
    city: Optional[str] = Query(None, description="Filter kota (layanan saat ini hanya Bandung)"),
    max_duration_min: Optional[int] = Query(None, description="Durasi maksimum dalam menit"),
    lat: Optional[float] = Query(None, description="Latitude posisi pengguna untuk kalkulasi jarak terdekat (Haversine)"),
    lon: Optional[float] = Query(None, description="Longitude posisi pengguna untuk kalkulasi jarak terdekat (Haversine)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Mengambil daftar rute wisata jalan kaki budaya terukur.
    Mendukung filter tema, kota, durasi, dan kalkulasi jarak GPS Haversine dari titik awal pengguna.
    """
    service = TrailService(db)
    return service.list_trails(
        theme=theme,
        city=city,
        max_duration_min=max_duration_min,
        user_lat=lat,
        user_lon=lon,
    )


@router.get(
    "/{trail_id}",
    response_model=TrailDetailResponse,
    summary="Detail Rute & Daftar Titik Pos (Waypoints)",
)
def get_trail_detail(
    trail_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Mengambil informasi lengkap rute beserta daftar waypoints (koordinat GPS dan radius toleransi).
    """
    service = TrailService(db)
    return service.get_trail_detail(trail_id)


@router.get(
    "/{trail_id}/pricing",
    response_model=TrailPricingResponse,
    summary="Kalkulasi Harga Tiket Dinamis",
)
def get_trail_pricing(
    trail_id: str,
    visit_time: Optional[str] = Query(
        None,
        description="Format waktu HH:MM (contoh: '06:30'). Jam pagi (05:00 - 08:30) mendapatkan diskon off-peak 20%",
    ),
    visit_date: Optional[str] = Query(
        None,
        description="Tanggal kunjungan YYYY-MM-DD untuk kalkulasi risiko hujan dan keramaian acara",
    ),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Menghitung harga tiket dinamis berdasarkan jumlah pos wisata, jam kunjungan,
    risiko hujan (Open-Meteo), keramaian acara (Kel 3), dan peringatan bahaya (Kel 2).
    """
    service = PricingService(db)
    return service.calculate_price_for_trail(trail_id=trail_id, visit_time=visit_time, visit_date=visit_date)


@router.get(
    "/{trail_id}/cultural-context",
    response_model=CulturalContextResponse,
    summary="Konteks Budaya & Acara Terdekat (Kel 3)",
)
def get_trail_cultural_context(
    trail_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Mengambil acara budaya dan kisah terdekat dari Kelompok 3 (Bandung Raya).
    """
    trail = TrailRepository(db).get_by_id(trail_id)
    if not trail:
        raise NotFoundException(
            code="TRAIL_NOT_FOUND",
            message=f"Rute jalan kaki dengan ID '{trail_id}' tidak ditemukan.",
        )
    return get_integration_service().get_cultural_context(trail)


@router.get(
    "/{trail_id}/health-support",
    response_model=HealthSupportResponse,
    summary="Dukungan Kesehatan, Apotek & Peringatan Bahaya (Kel 2)",
)
def get_trail_health_support(
    trail_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Mengambil apotek terdekat, ringkasan stok obat, dan peringatan bahaya jalan dari Kelompok 2.
    """
    trail = TrailRepository(db).get_by_id(trail_id)
    if not trail:
        raise NotFoundException(
            code="TRAIL_NOT_FOUND",
            message=f"Rute jalan kaki dengan ID '{trail_id}' tidak ditemukan.",
        )
    return get_integration_service().get_health_support(trail)


@router.get(
    "/{trail_id}/nearby-places",
    response_model=NearbyPlacesResponse,
    summary="Tempat Wisata di Sekitar Rute (Kel 1)",
)
def get_trail_nearby_places(
    trail_id: str,
    date: Optional[str] = Query(None, description="Tanggal kunjungan YYYY-MM-DD, untuk jam buka"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Tempat dari Katalog Tempat Kelompok 1 dalam radius 2,5 km dari rute,
    diurutkan dari pos terakhir, lengkap dengan jam buka dan info indoor/outdoor.
    """
    trail = TrailRepository(db).get_by_id(trail_id)
    if not trail:
        raise NotFoundException(
            code="TRAIL_NOT_FOUND",
            message=f"Rute jalan kaki dengan ID '{trail_id}' tidak ditemukan.",
        )
    return get_integration_service().get_nearby_places(trail, date)
