from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class UserRegisterRequest(BaseModel):
    email: EmailStr = Field(..., example="traveler@nusajalur.id")
    password: str = Field(..., min_length=6, example="password123")
    full_name: str = Field(..., min_length=2, example="Budi Santoso")
    as_curator: bool = Field(False, description="Daftar sebagai kurator lokal (membuat profil kurator sekaligus)")
    curator_bio: Optional[str] = Field(None, max_length=300, example="Pemerhati sejarah kampung kota Bandung.")


class UserLoginRequest(BaseModel):
    email: EmailStr = Field(..., example="demo@nusajalur.id")
    password: str = Field(..., example="demo1234")


class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    created_at: datetime
    curator_id: Optional[str] = Field(None, description="Diisi bila akun ini milik kurator lokal")

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=255, example="Budi Santoso")
    email: Optional[EmailStr] = Field(None, example="budi@nusajalur.id")


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., example="demo1234")
    new_password: str = Field(..., min_length=6, example="passwordBaru123")
