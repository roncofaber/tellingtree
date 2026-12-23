"""keep stories and media of deleted users

Revision ID: c3f1a7d2e9b4
Revises: a1b2c3d4e5f6
Create Date: 2026-12-23 00:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "c3f1a7d2e9b4"
down_revision: str | Sequence[str] | None = "a1b2c3d4e5f6"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_COLUMNS = (("stories", "author_id"), ("media", "uploaded_by_id"))


def upgrade() -> None:
    for table, column in _COLUMNS:
        name = f"fk_{table}_{column}_users"
        op.alter_column(table, column, existing_type=sa.Uuid(), nullable=True)
        op.drop_constraint(name, table, type_="foreignkey")
        op.create_foreign_key(
            name, table, "users", [column], ["id"], ondelete="SET NULL"
        )


def downgrade() -> None:
    # Rows orphaned by a deleted user fall back to the tree owner.
    for table, column in _COLUMNS:
        op.execute(
            f"UPDATE {table} SET {column} = trees.owner_id FROM trees "
            f"WHERE trees.id = {table}.tree_id AND {table}.{column} IS NULL"
        )
        name = f"fk_{table}_{column}_users"
        op.drop_constraint(name, table, type_="foreignkey")
        op.create_foreign_key(name, table, "users", [column], ["id"])
        op.alter_column(table, column, existing_type=sa.Uuid(), nullable=False)
