"""How much of a stored date is known: the day, only the month, or only the year.

Unknown parts are stored as 1, so "May 1900" is 1900-05-01 with precision "month".
"""

from datetime import date, timedelta
from typing import Literal

DatePrecision = Literal["day", "month", "year"]

APPROXIMATE = ("about", "before", "after", "between", "estimated", "calculated")


def effective_precision(
    value: date, qualifier: str | None, precision: str | None
) -> str:
    """Precision to use for a date, including records that never stored one."""
    if precision:
        return precision
    if qualifier == "year-only":
        return "year"
    if qualifier in APPROXIMATE and (value.month, value.day) == (1, 1):
        return "year"
    return "day"


def last_day(value: date, precision: str) -> date:
    """Latest day the date can refer to."""
    if precision == "year":
        return value.replace(month=12, day=31)
    if precision == "month":
        following = value.replace(day=28) + timedelta(days=4)
        return following - timedelta(days=following.day)
    return value


def reset_changed_dates(record, changes: dict, fields: tuple[str, ...]) -> None:
    """Drop the precision and original text of dates that change, unless new ones are given."""
    for field in fields:
        if field not in changes or changes[field] == getattr(record, field):
            continue
        changes.setdefault(f"{field}_precision", None)
        if hasattr(record, f"{field}_original"):
            changes.setdefault(f"{field}_original", None)


def normalize_year_only(data: dict) -> dict:
    """Turn the former "year-only" qualifier into an exact date with year precision."""
    for field in ("birth_date", "death_date"):
        if data.get(f"{field}_qualifier") == "year-only":
            data[f"{field}_qualifier"] = "exact"
            data[f"{field}_precision"] = "year"
    return data
