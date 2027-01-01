"""Keeps the product's details on each deal, so editing a product can't change it."""

import sqlalchemy as sa
from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Start empty, copy from each deal's product, then make them required. All in
    # one transaction: if any step fails, the tables stay as they were.
    op.add_column("deals", sa.Column("product_name", sa.String()))
    op.add_column("deals", sa.Column("category", sa.String()))
    op.add_column("deals", sa.Column("image", sa.String()))
    op.add_column("deals", sa.Column("normal_price", sa.Integer()))

    op.execute(
        "UPDATE deals SET product_name = products.name, category = products.category,"
        " image = products.image, normal_price = products.normal_price"
        " FROM products WHERE products.id = deals.product_id"
    )

    for name in ["product_name", "category", "image", "normal_price"]:
        op.alter_column("deals", name, nullable=False)
