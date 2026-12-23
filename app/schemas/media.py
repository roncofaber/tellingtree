import uuid
from datetime import datetime

from app.schemas.common import ResponseModel


class MediaResponse(ResponseModel):
    id: uuid.UUID
    tree_id: uuid.UUID
    story_id: uuid.UUID | None
    person_id: uuid.UUID | None
    uploaded_by_id: uuid.UUID | None
    filename: str
    original_filename: str
    mime_type: str
    size_bytes: int | None
    media_type: str
    caption: str | None
    created_at: datetime
