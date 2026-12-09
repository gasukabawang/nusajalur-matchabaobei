from sqlalchemy.orm import Session
from app.core.exceptions import BadRequestException, UnauthorizedException
from app.core.security import hash_password, verify_password, create_access_token
from app.domain.models import Curator, User
from app.domain.schemas.auth import (
    UserRegisterRequest,
    UserLoginRequest,
    UserResponse,
    TokenResponse,
    UserUpdateRequest,
    PasswordChangeRequest,
)
from app.infrastructure.repositories.user_repo import UserRepository


class AuthService:
    def __init__(self, db: Session):
        self.db = db
        self.user_repo = UserRepository(db)

    def register(self, req: UserRegisterRequest) -> TokenResponse:
        existing = self.user_repo.get_by_email(req.email)
        if existing:
            raise BadRequestException(
                code="EMAIL_ALREADY_REGISTERED",
                message=f"Email '{req.email}' sudah terdaftar. Silakan login.",
            )

        hashed = hash_password(req.password)
        user = self.user_repo.create(
            email=req.email,
            hashed_password=hashed,
            full_name=req.full_name,
        )
        if req.as_curator:
            # A curator account is a normal account linked to its own curator profile.
            curator = Curator(
                name=req.full_name.strip(),
                bio=(req.curator_bio or "").strip() or "Kurator lokal NusaJalur.",
                avatar_url="",  # the app shows initials until a photo is added
                badge="Kurator Lokal",
            )
            self.db.add(curator)
            self.db.flush()
            user.curator_id = curator.id
            self.db.commit()
            self.db.refresh(user)

        token = create_access_token(
            subject=user.id,
            extra_claims={"email": user.email, "name": user.full_name},
        )

        return TokenResponse(
            access_token=token,
            token_type="bearer",
            user=UserResponse.model_validate(user),
        )

    def login(self, req: UserLoginRequest) -> TokenResponse:
        user = self.user_repo.get_by_email(req.email)
        if not user or not verify_password(req.password, user.hashed_password):
            raise UnauthorizedException(
                code="INVALID_CREDENTIALS",
                message="Kombinasi email dan kata sandi salah.",
            )

        token = create_access_token(
            subject=user.id,
            extra_claims={"email": user.email, "name": user.full_name},
        )

        return TokenResponse(
            access_token=token,
            token_type="bearer",
            user=UserResponse.model_validate(user),
        )

    def update_profile(self, user: User, req: UserUpdateRequest) -> UserResponse:
        if req.email is not None:
            email = req.email.lower().strip()
            if email != user.email:
                existing = self.user_repo.get_by_email(email)
                if existing and existing.id != user.id:
                    raise BadRequestException(
                        code="EMAIL_ALREADY_REGISTERED",
                        message=f"Email '{email}' sudah dipakai akun lain.",
                    )
                user.email = email
        if req.full_name is not None:
            name = req.full_name.strip()
            if len(name) < 2:
                raise BadRequestException(code="INVALID_NAME", message="Nama minimal 2 karakter.")
            user.full_name = name
        self.user_repo.save(user)
        return UserResponse.model_validate(user)

    def change_password(self, user: User, req: PasswordChangeRequest) -> None:
        if not verify_password(req.current_password, user.hashed_password):
            raise BadRequestException(
                code="WRONG_PASSWORD",
                message="Kata sandi saat ini salah.",
            )
        user.hashed_password = hash_password(req.new_password)
        self.user_repo.save(user)
