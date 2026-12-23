"""add date precision

Revision ID: d8a4c6e1b705
Revises: c3f1a7d2e9b4
Create Date: 2026-12-23 00:00:01.000000

"""

import re
from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "d8a4c6e1b705"
down_revision: str | Sequence[str] | None = "c3f1a7d2e9b4"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_COLUMNS = {
    "persons": ("birth_date", "birth_date_2", "death_date", "death_date_2"),
    "relationships": ("start_date", "end_date"),
}
_MONTHS = [
    "JAN",
    "FEB",
    "MAR",
    "APR",
    "MAY",
    "JUN",
    "JUL",
    "AUG",
    "SEP",
    "OCT",
    "NOV",
    "DEC",
]
_DATE = re.compile(rf"(?:(?:(\d{{1,2}}) )?({'|'.join(_MONTHS)}) )?(\d{{3,4}})(?!\d)")


def _precisions(original: str, dates: list) -> list[str | None]:
    """Precision of each date in the imported text, or None if the date no longer matches the text."""
    found = _DATE.findall(original.upper())
    if "@#" in original or len(found) != len([d for d in dates if d]):
        return [None] * len(dates)
    result: list[str | None] = []
    for value, (day, month, year) in zip(dates, found):
        month_number = _MONTHS.index(month) + 1 if month else 1
        if (value.year, value.month, value.day) != (
            int(year),
            month_number,
            int(day or 1),
        ):
            return [None] * len(dates)
        result.append("day" if day else "month" if month else "year")
    return result + [None] * (len(dates) - len(result))


def upgrade() -> None:
    for table, columns in _COLUMNS.items():
        for column in columns:
            op.add_column(
                table, sa.Column(f"{column}_precision", sa.String(10), nullable=True)
            )

    conn = op.get_bind()
    for event in ("birth_date", "death_date"):
        rows = conn.execute(
            sa.text(
                f"SELECT id, {event}, {event}_2, {event}_original FROM persons "
                f"WHERE {event} IS NOT NULL AND {event}_original IS NOT NULL"
            )
        ).all()
        for person_id, start, end, original in rows:
            first, second = _precisions(original, [start, end])
            if first:
                conn.execute(
                    sa.text(
                        f"UPDATE persons SET {event}_precision = :first, {event}_2_precision = :second WHERE id = :id"
                    ),
                    {"first": first, "second": second, "id": person_id},
                )
        op.execute(
            f"UPDATE persons SET {event}_precision = 'year', {event}_qualifier = 'exact' "
            f"WHERE {event}_qualifier = 'year-only'"
        )

    # Imported marriages kept no original text. "1900" became 1 January, so do not claim to know the day.
    for column in _COLUMNS["relationships"]:
        op.execute(
            f"UPDATE relationships SET {column}_precision = 'year' "
            f"WHERE EXTRACT(MONTH FROM {column}) = 1 AND EXTRACT(DAY FROM {column}) = 1"
        )


def downgrade() -> None:
    for event in ("birth_date", "death_date"):
        op.execute(
            f"UPDATE persons SET {event}_qualifier = 'year-only' "
            f"WHERE {event}_qualifier = 'exact' AND {event}_precision = 'year'"
        )
    for table, columns in _COLUMNS.items():
        for column in columns:
            op.drop_column(table, f"{column}_precision")
