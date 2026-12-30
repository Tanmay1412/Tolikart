"""The tables that existed before Alembic was added.

Databases made before then already have some or all of them, so each table is
only created if it's missing. Existing tables and their data are left alone.
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    existing = set(sa.inspect(op.get_bind()).get_table_names())

    if "users" not in existing:
        op.create_table(
            "users",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(), nullable=False),
            sa.Column("email", sa.String(), nullable=False, unique=True),
            sa.Column("password_hash", sa.String(), nullable=False),
            sa.Column("is_admin", sa.Boolean(), nullable=False),
        )

    if "login_sessions" not in existing:
        op.create_table(
            "login_sessions",
            sa.Column("token_hash", sa.String(), primary_key=True),
            sa.Column(
                "user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False
            ),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        )
        op.create_index("ix_login_sessions_user_id", "login_sessions", ["user_id"])

    if "products" not in existing:
        op.create_table(
            "products",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("name", sa.String(), nullable=False, unique=True),
            sa.Column("category", sa.String(), nullable=False),
            sa.Column("image", sa.String(), nullable=False),
            sa.Column("normal_price", sa.Integer(), nullable=False),
        )

    if "deals" not in existing:
        op.create_table(
            "deals",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column(
                "product_id", sa.Integer(), sa.ForeignKey("products.id"), nullable=False
            ),
            sa.Column("people_joined", sa.Integer(), nullable=False),
            sa.Column("ends_at", sa.DateTime(timezone=True), nullable=False),
        )

    if "price_levels" not in existing:
        op.create_table(
            "price_levels",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column(
                "deal_id", sa.Integer(), sa.ForeignKey("deals.id"), nullable=False
            ),
            sa.Column("people", sa.Integer(), nullable=False),
            sa.Column("price", sa.Integer(), nullable=False),
            sa.UniqueConstraint("deal_id", "people"),
        )
