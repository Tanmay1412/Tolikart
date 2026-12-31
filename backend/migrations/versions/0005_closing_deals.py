"""Adds the final result to deals, and allows one open round per product."""

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Empty for every deal that exists now: none has been closed yet.
    op.add_column("deals", sa.Column("closed_at", sa.DateTime(timezone=True)))
    op.add_column("deals", sa.Column("final_people", sa.Integer()))
    op.add_column("deals", sa.Column("result", sa.String()))
    op.add_column("deals", sa.Column("final_price", sa.Integer()))

    op.create_check_constraint(
        "deals_result_check",
        "deals",
        "result IN ('cancelled', 'first_price', 'lower_price')",
    )
    op.create_check_constraint(
        "deals_closed_check",
        "deals",
        "(closed_at IS NULL) = (result IS NULL)"
        " AND (closed_at IS NULL) = (final_people IS NULL)"
        " AND (final_price IS NOT NULL)"
        " = (result IS NOT NULL AND result <> 'cancelled')",
    )
    op.create_index(
        "one_open_deal_per_product",
        "deals",
        ["product_id"],
        unique=True,
        postgresql_where=sa.text("closed_at IS NULL"),
    )
