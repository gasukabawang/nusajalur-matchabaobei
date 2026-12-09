from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.application.curator_service import CuratorService
from app.application.trail_service import TrailService
from app.domain.models import User
from app.domain.schemas.curator import CuratorDashboardResponse, CuratorProfileUpdate, NewTrailRequest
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
