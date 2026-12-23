import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.schemas.common import ResponseModel, reject_null

MemberRole = Literal["viewer", "editor", "admin"]
TreeRole = Literal["owner"] | MemberRole


class TreeCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    icon: str | None = Field(None, max_length=100)
    is_public: bool = False


class TreeUpdate(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=255)
    description: str | None = None
    icon: str | None = Field(None, max_length=100)
    is_public: bool | None = None
    slug: str | None = Field(
        None, min_length=1, max_length=280, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
    )

    @field_validator("name", "is_public")
    @classmethod
    def _not_null(cls, v):
        return reject_null(v)


class TreeResponse(ResponseModel):
    id: uuid.UUID
    owner_id: uuid.UUID
    name: str
    slug: str
    description: str | None
    icon: str | None
    is_public: bool
    role: TreeRole
    created_at: datetime
    updated_at: datetime


class TreeTransfer(BaseModel):
    new_owner_id: uuid.UUID


class TreeMemberCreate(BaseModel):
    username: str
    role: MemberRole = "viewer"


class TreeMemberUpdate(BaseModel):
    role: MemberRole


class TreeMemberResponse(ResponseModel):
    id: uuid.UUID
    tree_id: uuid.UUID
    user_id: uuid.UUID
    role: TreeRole
    created_at: datetime
    username: str | None = None
    has_avatar: bool = False
