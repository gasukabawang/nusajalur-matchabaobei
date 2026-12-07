from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.application.auth_service import AuthService
from app.domain.schemas.auth import PasswordChangeRequest, UserResponse, UserUpdateRequest

from app.api.deps import get_current_user
from app.application.pass_service import PassService
from app.domain.models import User
from app.domain.schemas.pass_ticket import UserTripHistoryResponse
from app.infrastructure.database import get_db

router = APIRouter(prefix="/users", tags=["User Profile & Trips"])


@router.get(
    "/me/trips",
    response_model=UserTripHistoryResponse,
    summary="Riwayat Perjalanan & Agregasi Kebugaran Pengguna",
)
def get_my_trips(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Mengambil riwayat tiket/pass yang dibeli, progres check-in tiap titik pos,
    serta total akumulasi langkah kaki dan kalori yang telah dicapai pengguna.
    """
    service = PassService(db)
    return service.get_user_trip_history(user=current_user)


@router.get("/me", response_model=UserResponse, summary="Profil Pengguna Saat Ini")
def get_me(current_user: User = Depends(get_current_user)):
    """Mengambil data profil pengguna yang sedang login."""
    return UserResponse.model_validate(current_user)


@router.put("/me", response_model=UserResponse, summary="Ubah Profil Pengguna")
@router.patch("/me", response_model=UserResponse, include_in_schema=False)
def update_me(
    req: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mengubah nama lengkap dan/atau email pengguna yang sedang login."""
    return AuthService(db).update_profile(current_user, req)


@router.put("/me/password", status_code=status.HTTP_204_NO_CONTENT, summary="Ganti Kata Sandi")
def change_my_password(
    req: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mengganti kata sandi setelah memverifikasi kata sandi saat ini."""
    AuthService(db).change_password(current_user, req)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
