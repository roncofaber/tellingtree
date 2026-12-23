"""add_user_avatar_path

Revision ID: 14ca056e3ca2
Revises: defb36db9bcf
Create Date: 2026-04-22 22:49:14.295344

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "14ca056e3ca2"
down_revision: str | Sequence[str] | None = "defb36db9bcf"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "users", sa.Column("avatar_path", sa.String(length=500), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("users", "avatar_path")
