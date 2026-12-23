from typing import Generic, TypeVar

from pydantic import BaseModel

T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    items: list[T]
    total: int
    skip: int
    limit: int


def reject_null(value):
    """For update schemas: the field may be omitted, but not set to null."""
    if value is None:
        raise ValueError("must not be null")
    return value
