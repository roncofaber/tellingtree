import uuid
from datetime import date, datetime

from pydantic import BaseModel, Field, model_validator

from app.core.date_precision import (
    DatePrecision,
    effective_precision,
    last_day,
    normalize_year_only,
)
from app.schemas.common import ResponseModel


def _normalize(values: dict) -> dict:
    values = normalize_year_only(dict(values))
    for key in ("given_name", "family_name", "maiden_name", "nickname"):
        v = values.get(key)
        if isinstance(v, str):
            v = v.strip()
            values[key] = v if v else None
    return values


def check_life_dates(p) -> None:
    """Reject a death before birth, but only when the qualifiers make it certain."""
    birth_qualifiers = (None, "", "exact", "after", "between")
    earliest_birth = (
        p.birth_date if p.birth_date_qualifier in birth_qualifiers else None
    )
    if p.death_date is not None and p.death_date_qualifier in (
        None,
        "",
        "exact",
        "before",
    ):
        latest, precision = p.death_date, p.death_date_precision
    elif p.death_date_qualifier == "between":
        latest, precision = p.death_date_2, p.death_date_2_precision
    else:
        latest, precision = None, None
    latest_death = latest and last_day(
        latest, effective_precision(latest, p.death_date_qualifier, precision)
    )
    if earliest_birth and latest_death and latest_death < earliest_birth:
        raise ValueError("Death date cannot be before birth date")


class PersonCreate(BaseModel):
    given_name: str | None = Field(None, max_length=500)
    family_name: str | None = Field(None, max_length=500)
    maiden_name: str | None = Field(None, max_length=500)
    nickname: str | None = Field(None, max_length=255)

    birth_date: date | None = None
    birth_date_qualifier: str | None = Field(None, max_length=20)
    birth_date_2: date | None = None
    birth_date_precision: DatePrecision | None = None
    birth_date_2_precision: DatePrecision | None = None
    birth_date_original: str | None = Field(None, max_length=255)
    death_date: date | None = None
    death_date_qualifier: str | None = Field(None, max_length=20)
    death_date_2: date | None = None
    death_date_precision: DatePrecision | None = None
    death_date_2_precision: DatePrecision | None = None
    death_date_original: str | None = Field(None, max_length=255)
    birth_location: str | None = Field(None, max_length=255)
    birth_place_id: uuid.UUID | None = None
    death_location: str | None = Field(None, max_length=255)
    death_place_id: uuid.UUID | None = None
    gender: str | None = Field(None, max_length=50)
    is_living: bool | None = None
    occupation: str | None = Field(None, max_length=255)
    nationalities: list[str] | None = None
    education: str | None = None
    bio: str | None = None
    profile_picture_id: uuid.UUID | None = None

    @model_validator(mode="before")
    @classmethod
    def normalize(cls, values: dict) -> dict:
        return _normalize(values)

    @model_validator(mode="after")
    def check_dates(self):
        check_life_dates(self)
        return self


class PersonUpdate(BaseModel):
    given_name: str | None = Field(None, max_length=500)
    family_name: str | None = Field(None, max_length=500)
    maiden_name: str | None = Field(None, max_length=500)
    nickname: str | None = Field(None, max_length=255)
    birth_date: date | None = None
    birth_date_qualifier: str | None = Field(None, max_length=20)
    birth_date_2: date | None = None
    birth_date_precision: DatePrecision | None = None
    birth_date_2_precision: DatePrecision | None = None
    birth_date_original: str | None = Field(None, max_length=255)
    death_date: date | None = None
    death_date_qualifier: str | None = Field(None, max_length=20)
    death_date_2: date | None = None
    death_date_precision: DatePrecision | None = None
    death_date_2_precision: DatePrecision | None = None
    death_date_original: str | None = Field(None, max_length=255)
    birth_location: str | None = Field(None, max_length=255)
    birth_place_id: uuid.UUID | None = None
    death_location: str | None = Field(None, max_length=255)
    death_place_id: uuid.UUID | None = None
    gender: str | None = Field(None, max_length=50)
    is_living: bool | None = None
    occupation: str | None = Field(None, max_length=255)
    nationalities: list[str] | None = None
    education: str | None = None
    bio: str | None = None
    profile_picture_id: uuid.UUID | None = None

    @model_validator(mode="before")
    @classmethod
    def normalize(cls, values: dict) -> dict:
        return _normalize(values)

    @model_validator(mode="after")
    def check_dates(self):
        check_life_dates(self)
        return self


class PersonSummary(ResponseModel):
    """A person as listed: everything but the long texts."""

    id: uuid.UUID
    given_name: str | None
    family_name: str | None
    maiden_name: str | None
    nickname: str | None
    birth_date: date | None
    birth_date_qualifier: str | None
    birth_date_2: date | None
    birth_date_precision: DatePrecision | None
    birth_date_2_precision: DatePrecision | None
    birth_date_original: str | None
    death_date: date | None
    death_date_qualifier: str | None
    death_date_2: date | None
    death_date_precision: DatePrecision | None
    death_date_2_precision: DatePrecision | None
    death_date_original: str | None
    birth_location: str | None
    birth_place_id: uuid.UUID | None
    death_location: str | None
    death_place_id: uuid.UUID | None
    gender: str | None
    is_living: bool | None
    occupation: str | None
    nationalities: list[str] | None
    has_bio: bool
    profile_picture_id: uuid.UUID | None
    created_at: datetime


class PersonResponse(PersonSummary):
    tree_id: uuid.UUID
    education: str | None
    bio: str | None
    deleted_at: datetime | None
    updated_at: datetime
