"""Adds the delivery status to orders."""

import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Empty for every order that exists now: none has been packed yet.
    op.add_column("orders", sa.Column("delivery_status", sa.String()))
    op.create_check_constraint(
        "orders_delivery_check",
        "orders",
        "delivery_status IS NULL OR (status = 'paid'"
        " AND delivery_status IN ('packed', 'shipped', 'delivered'))",
    )
