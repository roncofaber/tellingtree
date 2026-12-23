import re
import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.core.security import BCRYPT_MAX_BYTES
from app.schemas.common import ResponseModel

_PASSWORD_RE = re.compile(r"^(?=.*[A-Z]|.*[0-9]|.*[^A-Za-z0-9]).{8,}$")


def _validate_password(v: str) -> str:
    if len(v.encode()) > BCRYPT_MAX_BYTES:
        raise ValueError(f"Password must be at most {BCRYPT_MAX_BYTES} bytes long.")
    if not _PASSWORD_RE.match(v):
        raise ValueError(
            "Password must be at least 8 characters and contain at least one "
            "uppercase letter, number, or symbol."
        )
    return v


class UserCreate(BaseModel):
    email: EmailStr
    username: str = Field(
        ..., min_length=3, max_length=100, pattern=r"^[a-zA-Z0-9_-]+$"
    )
    password: str = Field(..., min_length=8, max_length=128)
    full_name: str | None = Field(None, max_length=255)
    invite_token: str | None = Field(None, max_length=64)

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        return _validate_password(v)


class UserUpdate(BaseModel):
    full_name: str | None = Field(None, max_length=255)
    email: EmailStr | None = None


class UserPreferences(BaseModel):
    pinned_trees: list[str] | None = None
    tree_order: list[str] | None = None
    theme: Literal["light", "dark", "system"] | None = None
    sidebar_collapsed: bool | None = None
    dashboard_view: Literal["grid", "list"] | None = None


class UserResponse(ResponseModel):
    id: uuid.UUID
    email: str
    username: str
    full_name: str | None
    is_active: bool
    is_approved: bool = False
    is_superadmin: bool = False
    created_at: datetime
    has_avatar: bool = False
    preferences: UserPreferences | None = None
    last_active_at: datetime | None = None


class Token(ResponseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class LoginRequest(BaseModel):
    username: str
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str | None = None


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        return _validate_password(v)


class AccountDelete(BaseModel):
    password: str
