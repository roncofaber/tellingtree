import uuid
from datetime import date, datetime

from pydantic import BaseModel, Field, model_validator


def _trim_names(values: dict) -> dict:
    for key in ("given_name", "family_name", "maiden_name", "nickname"):
        v = values.get(key)
        if isinstance(v, str):
            v = v.strip()
            values[key] = v if v else None
    return values


def check_life_dates(p) -> None:
    """Reject a death before birth, but only when the qualifiers make it certain."""
    birth_qualifiers = (None, "", "exact", "year-only", "after", "between")
    earliest_birth = p.birth_date if p.birth_date_qualifier in birth_qualifiers else None
    if p.death_date is None:
        latest_death = None
    elif p.death_date_qualifier in (None, "", "exact", "before"):
        latest_death = p.death_date
    elif p.death_date_qualifier == "year-only":
        latest_death = p.death_date.replace(month=12, day=31)
    elif p.death_date_qualifier == "between":
        latest_death = p.death_date_2
    else:
        latest_death = None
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
    birth_date_original: str | None = Field(None, max_length=255)
    death_date: date | None = None
    death_date_qualifier: str | None = Field(None, max_length=20)
    death_date_2: date | None = None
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
    def trim_names(cls, values: dict) -> dict:
        return _trim_names(values)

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
    birth_date_original: str | None = Field(None, max_length=255)
    death_date: date | None = None
    death_date_qualifier: str | None = Field(None, max_length=20)
    death_date_2: date | None = None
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
    def trim_names(cls, values: dict) -> dict:
        return _trim_names(values)

    @model_validator(mode="after")
    def check_dates(self):
        check_life_dates(self)
        return self


class PersonResponse(BaseModel):
    id: uuid.UUID
    tree_id: uuid.UUID
    given_name: str | None
    family_name: str | None
    maiden_name: str | None
    nickname: str | None
    birth_date: date | None
    birth_date_qualifier: str | None
    birth_date_2: date | None
    birth_date_original: str | None
    death_date: date | None
    death_date_qualifier: str | None
    death_date_2: date | None
    death_date_original: str | None
    birth_location: str | None
    birth_place_id: uuid.UUID | None
    death_location: str | None
    death_place_id: uuid.UUID | None
    gender: str | None
    is_living: bool | None
    occupation: str | None
    nationalities: list[str] | None
    education: str | None
    bio: str | None
    profile_picture_id: uuid.UUID | None
    deleted_at: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
