"""Adds 16 sample products, and gives the first 8 real photos.

Only adds rows and updates details that are still the original samples. Prices,
stock, timers, orders and closed deals are never touched.
"""

from datetime import datetime, timedelta, timezone

import sqlalchemy as sa
from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None

# The grey placeholder pictures, which now have a photo with the same name.
PLACEHOLDERS = [
    "earbuds",
    "smartwatch",
    "sneakers",
    "backpack",
    "cookware",
    "lamp",
    "face-serum",
    "hair-dryer",
]

# name, category, photo, normal price, price from 10 people, price from 50 people,
# sample starting number, days until the deal ends. Prices are in paise.
PRODUCTS = [
    ("Over-Ear Headphones", "Electronics", "headphones", 299900, 229900, 189900, 44, 5),
    ("Wooden Bluetooth Speaker", "Electronics", "speaker", 219900, 169900, 129900, 18, 10),
    ("Classic Sunglasses", "Fashion", "sunglasses", 129900, 89900, 69900, 27, 7),
    ("Denim Jacket", "Fashion", "denim-jacket", 249900, 189900, 159900, 41, 13),
    ("Striped Coffee Mug", "Home and kitchen", "striped-mug", 49900, 34900, 24900, 8, 5),
    ("Lace Cushion Set", "Home and kitchen", "cushions", 119900, 89900, 64900, 36, 8),
    ("Makeup Brush Set", "Beauty", "makeup-brushes", 99900, 69900, 49900, 45, 6),
    ("Eyeshadow Palette", "Beauty", "eyeshadow-palette", 129900, 94900, 74900, 29, 11),
    ("Yoga Mat", "Sports", "yoga-mat", 99900, 69900, 54900, 39, 4),
    ("Dumbbell Pair", "Sports", "dumbbells", 149900, 114900, 89900, 24, 9),
    ("Training Football", "Sports", "football", 89900, 64900, 49900, 53, 12),
    ("Tennis Ball Pack", "Sports", "tennis-balls", 39900, 29900, 22900, 7, 7),
    ("Ruled Notebook", "Lifestyle", "notebook", 29900, 21900, 15900, 32, 5),
    ("Indoor Plant", "Lifestyle", "plant", 69900, 49900, 39900, 42, 10),
    ("Reed Diffuser Set", "Lifestyle", "diffuser", 89900, 64900, 47900, 19, 13),
    ("Beginner Ukulele", "Lifestyle", "ukulele", 249900, 189900, 149900, 26, 8),
]


def upgrade() -> None:
    connection = op.get_bind()

    # Open deals keep their own copy of these details, so update that copy too.
    # Deals first, then products: the same order in which the app locks them.
    for table, only_open in [("deals", " AND closed_at IS NULL"), ("products", "")]:
        for name in PLACEHOLDERS:
            connection.execute(
                sa.text(f"UPDATE {table} SET image = :new WHERE image = :old{only_open}"),
                {"new": f"/images/{name}.webp", "old": f"/images/{name}.svg"},
            )
        connection.execute(
            sa.text(
                f"UPDATE {table} SET category = 'Home and kitchen'"
                f" WHERE category = 'Home'{only_open}"
            )
        )

    now = datetime.now(timezone.utc)
    for name, category, photo, normal, first, lowest, people, days in PRODUCTS:
        details = {
            "name": name,
            "category": category,
            "image": f"/images/{photo}.webp",
            "normal": normal,
        }
        product_id = connection.scalar(
            sa.text(
                "INSERT INTO products (name, category, image, normal_price)"
                " VALUES (:name, :category, :image, :normal)"
                " ON CONFLICT (name) DO NOTHING RETURNING id"
            ),
            details,
        )
        # An admin already added a product with this name: leave theirs alone.
        if product_id is None:
            continue

        deal_id = connection.scalar(
            sa.text(
                "INSERT INTO deals (product_id, product_name, category, image,"
                " normal_price, people_joined, stock, ends_at)"
                " VALUES (:product_id, :name, :category, :image, :normal, :people,"
                " 100, :ends_at) RETURNING id"
            ),
            {
                **details,
                "product_id": product_id,
                "people": people,
                "ends_at": now + timedelta(days=days),
            },
        )
        connection.execute(
            sa.text(
                "INSERT INTO price_levels (deal_id, people, price)"
                " VALUES (:deal_id, :people, :price)"
            ),
            [
                {"deal_id": deal_id, "people": 10, "price": first},
                {"deal_id": deal_id, "people": 50, "price": lowest},
            ],
        )
