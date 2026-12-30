"""Adds stock to deals, and the orders table."""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Deals that already exist get 100 items. After that there is no default,
    # so every new deal has to say how much stock it has.
    op.add_column(
        "deals", sa.Column("stock", sa.Integer(), nullable=False, server_default="100")
    )
    op.alter_column("deals", "stock", server_default=None)
    op.create_check_constraint("deals_stock_check", "deals", "stock >= 0")

    op.create_table(
        "orders",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("deal_id", sa.Integer(), sa.ForeignKey("deals.id"), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("item_price", sa.Integer(), nullable=False),
        sa.Column("shipping_price", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("phone", sa.String(), nullable=False),
        sa.Column("address", sa.String(), nullable=False),
        sa.Column("pincode", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('pending', 'paid', 'expired')", name="orders_status_check"
        ),
    )
    op.create_index("ix_orders_user_id", "orders", ["user_id"])
    op.create_index("ix_orders_deal_id", "orders", ["deal_id"])
    op.create_index(
        "one_active_order_per_user_and_deal",
        "orders",
        ["user_id", "deal_id"],
        unique=True,
        postgresql_where=sa.text("status IN ('pending', 'paid')"),
    )
