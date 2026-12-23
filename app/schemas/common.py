from typing import Generic, TypeVar

from pydantic import BaseModel, ConfigDict

T = TypeVar("T")


class ResponseModel(BaseModel):
    """Fields with a default are always sent, so the OpenAPI schema lists them as required."""

    model_config = ConfigDict(
        from_attributes=True, json_schema_serialization_defaults_required=True
    )


class PaginatedResponse(ResponseModel, Generic[T]):
    items: list[T]
    total: int
    skip: int
    limit: int


def reject_null(value):
    """For update schemas: the field may be omitted, but not set to null."""
    if value is None:
        raise ValueError("must not be null")
    return value
