"""Renames the sample speaker to match its photo.

Only the product and its open deal get the new name. Closed deals, orders and
prices are never touched.
"""

import sqlalchemy as sa
from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    connection = op.get_bind()

    # Only our sample, recognised by its photo. Product names are unique, so if an
    # admin already uses the new name, nothing changes.
    product_id = connection.scalar(
        sa.text(
            "SELECT id FROM products WHERE name = 'Wooden Bluetooth Speaker'"
            " AND image = '/images/speaker.webp' AND NOT EXISTS"
            " (SELECT 1 FROM products WHERE name = 'Walnut Bookshelf Speaker')"
        )
    )
    if product_id is None:
        return

    # Deal first, then product: the same order in which the app locks them.
    connection.execute(
        sa.text(
            "UPDATE deals SET product_name = 'Walnut Bookshelf Speaker'"
            " WHERE product_id = :id AND closed_at IS NULL"
        ),
        {"id": product_id},
    )
    connection.execute(
        sa.text("UPDATE products SET name = 'Walnut Bookshelf Speaker' WHERE id = :id"),
        {"id": product_id},
    )
