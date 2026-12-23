"""add_deleted_at_indexes

Revision ID: d1baf800f96a
Revises: f664775c6c13
Create Date: 2026-04-22 16:19:53.490420

"""

from collections.abc import Sequence

from alembic import op

revision: str = "d1baf800f96a"
down_revision: str | Sequence[str] | None = "f664775c6c13"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_index("ix_persons_deleted_at", "persons", ["deleted_at"])
    op.create_index("ix_stories_deleted_at", "stories", ["deleted_at"])


def downgrade() -> None:
    op.drop_index("ix_stories_deleted_at", table_name="stories")
    op.drop_index("ix_persons_deleted_at", table_name="persons")
