import uuid
from datetime import date, datetime

from pydantic import BaseModel, Field, field_validator, model_validator

from app.core.date_precision import DatePrecision, last_day
from app.schemas.common import reject_null


def ends_before_start(rel) -> bool:
    if not rel.start_date or not rel.end_date:
        return False
    return last_day(rel.end_date, rel.end_date_precision or "day") < rel.start_date


def _check_rel_dates(self):
    if ends_before_start(self):
        raise ValueError("End date cannot be before start date")
    return self


class RelationshipCreate(BaseModel):
    person_a_id: uuid.UUID
    person_b_id: uuid.UUID
    relationship_type: str = Field(..., min_length=1, max_length=100)
    start_date: date | None = None
    start_date_precision: DatePrecision | None = None
    end_date: date | None = None
    end_date_precision: DatePrecision | None = None
    notes: str | None = None

    @model_validator(mode="after")
    def check_dates(self):
        return _check_rel_dates(self)


class RelationshipUpdate(BaseModel):
    relationship_type: str | None = Field(None, min_length=1, max_length=100)
    start_date: date | None = None
    start_date_precision: DatePrecision | None = None
    end_date: date | None = None
    end_date_precision: DatePrecision | None = None
    notes: str | None = None

    @field_validator("relationship_type")
    @classmethod
    def _not_null(cls, v):
        return reject_null(v)

    @model_validator(mode="after")
    def check_dates(self):
        return _check_rel_dates(self)


class RelationshipResponse(BaseModel):
    id: uuid.UUID
    tree_id: uuid.UUID
    person_a_id: uuid.UUID
    person_b_id: uuid.UUID
    relationship_type: str
    start_date: date | None
    start_date_precision: str | None
    end_date: date | None
    end_date_precision: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
