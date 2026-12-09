from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.application.curator_service import CuratorService
from app.application.trail_service import TrailService
from app.domain.models import User
from app.domain.schemas.curator import (
    CuratorDashboardResponse,
    CuratorProfileUpdate,
    CuratorTrailEditResponse,
    CuratorTrailSummary,
    NewTrailRequest,
    TrailStatusUpdate,
)
from app.domain.schemas.trail import CuratorProfile, TrailDetailResponse
from app.infrastructure.database import get_db

router = APIRouter(prefix="/curator", tags=["Curator (Trail Composer)"])


@router.get("/me", response_model=CuratorDashboardResponse, summary="Dasbor Kurator: Rute Kelolaan & Komisi 15%")
def curator_dashboard(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Profil kurator, rute yang dikelolanya, tiket terjual, dan total komisi 15% kurator. Khusus akun kurator."""
    return CuratorService(db).dashboard(current_user)


@router.patch("/me", response_model=CuratorProfile, summary="Ubah Profil Publik Kurator")
def update_curator_profile(
    req: CuratorProfileUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Ubah nama tampilan dan bio kurator yang tampil di halaman detail rute."""
    return CuratorService(db).update_profile(current_user, req)


@router.post(
    "/trails",
    response_model=TrailDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Terbitkan Rute Baru (Kurator)",
)
def create_trail(req: NewTrailRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Kurator menerbitkan rute baru beserta titik pos, cerita, dan promo UMKM.
    Rute langsung aktif di katalog dan bisa dibeli serta dipakai check-in."""
    trail = CuratorService(db).create_trail(current_user, req)
    return TrailService(db).get_trail_detail(trail.id)


@router.get("/trails/{trail_id}", response_model=CuratorTrailEditResponse, summary="Data Lengkap Rute untuk Diedit (Kurator)")
def get_trail_for_edit(trail_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Data rute milik kurator termasuk cerita dan detail kupon tiap pos, untuk form edit."""
    return CuratorService(db).get_trail_for_edit(current_user, trail_id)


@router.put("/trails/{trail_id}", response_model=TrailDetailResponse, summary="Edit Rute (Kurator)")
def update_trail(
    trail_id: str, req: NewTrailRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Ubah rute milik kurator. Bila tiket sudah terjual, jumlah pos, koordinat, dan radius terkunci
    (409 `TRAIL_STOPS_LOCKED`); judul, deskripsi, harga, cerita, dan promo tetap bisa diubah."""
    trail = CuratorService(db).update_trail(current_user, trail_id, req)
    return TrailService(db).get_trail_detail(trail.id)


@router.patch("/trails/{trail_id}/status", response_model=CuratorTrailSummary, summary="Aktifkan / Nonaktifkan Rute (Kurator)")
def set_trail_status(
    trail_id: str, req: TrailStatusUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """`ARCHIVED` menyembunyikan rute dari katalog dan menutup pembelian baru; tiket yang sudah terjual tetap berlaku.
    `ACTIVE` menampilkannya lagi."""
    return CuratorService(db).set_status(current_user, trail_id, req.status)


@router.delete("/trails/{trail_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Hapus Rute (Kurator)")
def delete_trail(trail_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Hapus permanen rute yang belum pernah terjual. Rute dengan tiket terjual mendapat 409 `TRAIL_HAS_PASSES`
    dan sebaiknya dinonaktifkan."""
    CuratorService(db).delete_trail(current_user, trail_id)
