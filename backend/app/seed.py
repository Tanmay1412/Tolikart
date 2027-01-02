"""Fills the database with the 24 sample products.

Run it from the backend folder: python -m app.seed

It is safe to run again: existing rows are updated instead of duplicated.
Each run resets the open sample deals, including their end times. Deals whose
timer has ended are closed first. Closed deals and deals with orders are never changed.
"""

from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.closing import close_ended_deals
from app.database import SessionLocal, engine
from app.migrate import run_migrations
from app.models import Deal, Order, PriceLevel, Product

# The sample products the frontend shows. Prices are in paise.
# Migration 0008 added the last 16 to databases that already existed, and 0009
# renamed the speaker.
# price_levels maps group size to price.
# starting_people is a made-up number. Real paid orders are added on top of it.
# days_left is spread from 3 to 14 days, so the deals don't all end together.
SAMPLE_PRODUCTS = [
    {
        "name": "Wireless Earbuds",
        "category": "Electronics",
        "image": "/images/earbuds.webp",
        "normal_price": 249900,
        "price_levels": {50: 149900, 10: 179900},
        "starting_people": 34,
        "stock": 100,
        "days_left": 6,
    },
    {
        "name": "Smart Watch",
        "category": "Electronics",
        "image": "/images/smartwatch.webp",
        "normal_price": 399900,
        "price_levels": {50: 279900, 10: 319900},
        "starting_people": 58,
        "stock": 100,
        "days_left": 9,
    },
    {
        "name": "Running Sneakers",
        "category": "Fashion",
        "image": "/images/sneakers.webp",
        "normal_price": 199900,
        "price_levels": {50: 119900, 10: 149900},
        "starting_people": 21,
        "stock": 100,
        "days_left": 4,
    },
    {
        "name": "Travel Backpack",
        "category": "Fashion",
        "image": "/images/backpack.webp",
        "normal_price": 149900,
        "price_levels": {50: 89900, 10: 109900},
        "starting_people": 9,
        "stock": 100,
        "days_left": 12,
    },
    {
        "name": "Cookware Set",
        "category": "Home and kitchen",
        "image": "/images/cookware.webp",
        "normal_price": 349900,
        "price_levels": {50: 229900, 10: 269900},
        "starting_people": 47,
        "stock": 100,
        "days_left": 11,
    },
    {
        "name": "Desk Lamp",
        "category": "Home and kitchen",
        "image": "/images/lamp.webp",
        "normal_price": 99900,
        "price_levels": {50: 60000, 10: 80000},
        "starting_people": 112,
        "stock": 100,
        "days_left": 3,
    },
    {
        "name": "Face Serum",
        "category": "Beauty",
        "image": "/images/face-serum.webp",
        "normal_price": 79950,
        "price_levels": {50: 49950, 10: 59950},
        "starting_people": 15,
        "stock": 100,
        "days_left": 8,
    },
    {
        "name": "Hair Dryer",
        "category": "Beauty",
        "image": "/images/hair-dryer.webp",
        "normal_price": 179900,
        "price_levels": {50: 109900, 10: 134900},
        "starting_people": 63,
        "stock": 100,
        "days_left": 14,
    },
    {
        "name": "Over-Ear Headphones",
        "category": "Electronics",
        "image": "/images/headphones.webp",
        "normal_price": 299900,
        "price_levels": {50: 189900, 10: 229900},
        "starting_people": 44,
        "stock": 100,
        "days_left": 5,
    },
    {
        "name": "Walnut Bookshelf Speaker",
        "category": "Electronics",
        "image": "/images/speaker.webp",
        "normal_price": 219900,
        "price_levels": {50: 129900, 10: 169900},
        "starting_people": 18,
        "stock": 100,
        "days_left": 10,
    },
    {
        "name": "Classic Sunglasses",
        "category": "Fashion",
        "image": "/images/sunglasses.webp",
        "normal_price": 129900,
        "price_levels": {50: 69900, 10: 89900},
        "starting_people": 27,
        "stock": 100,
        "days_left": 7,
    },
    {
        "name": "Denim Jacket",
        "category": "Fashion",
        "image": "/images/denim-jacket.webp",
        "normal_price": 249900,
        "price_levels": {50: 159900, 10: 189900},
        "starting_people": 41,
        "stock": 100,
        "days_left": 13,
    },
    {
        "name": "Striped Coffee Mug",
        "category": "Home and kitchen",
        "image": "/images/striped-mug.webp",
        "normal_price": 49900,
        "price_levels": {50: 24900, 10: 34900},
        "starting_people": 8,
        "stock": 100,
        "days_left": 5,
    },
    {
        "name": "Lace Cushion Set",
        "category": "Home and kitchen",
        "image": "/images/cushions.webp",
        "normal_price": 119900,
        "price_levels": {50: 64900, 10: 89900},
        "starting_people": 36,
        "stock": 100,
        "days_left": 8,
    },
    {
        "name": "Makeup Brush Set",
        "category": "Beauty",
        "image": "/images/makeup-brushes.webp",
        "normal_price": 99900,
        "price_levels": {50: 49900, 10: 69900},
        "starting_people": 45,
        "stock": 100,
        "days_left": 6,
    },
    {
        "name": "Eyeshadow Palette",
        "category": "Beauty",
        "image": "/images/eyeshadow-palette.webp",
        "normal_price": 129900,
        "price_levels": {50: 74900, 10: 94900},
        "starting_people": 29,
        "stock": 100,
        "days_left": 11,
    },
    {
        "name": "Yoga Mat",
        "category": "Sports",
        "image": "/images/yoga-mat.webp",
        "normal_price": 99900,
        "price_levels": {50: 54900, 10: 69900},
        "starting_people": 39,
        "stock": 100,
        "days_left": 4,
    },
    {
        "name": "Dumbbell Pair",
        "category": "Sports",
        "image": "/images/dumbbells.webp",
        "normal_price": 149900,
        "price_levels": {50: 89900, 10: 114900},
        "starting_people": 24,
        "stock": 100,
        "days_left": 9,
    },
    {
        "name": "Training Football",
        "category": "Sports",
        "image": "/images/football.webp",
        "normal_price": 89900,
        "price_levels": {50: 49900, 10: 64900},
        "starting_people": 53,
        "stock": 100,
        "days_left": 12,
    },
    {
        "name": "Tennis Ball Pack",
        "category": "Sports",
        "image": "/images/tennis-balls.webp",
        "normal_price": 39900,
        "price_levels": {50: 22900, 10: 29900},
        "starting_people": 7,
        "stock": 100,
        "days_left": 7,
    },
    {
        "name": "Ruled Notebook",
        "category": "Lifestyle",
        "image": "/images/notebook.webp",
        "normal_price": 29900,
        "price_levels": {50: 15900, 10: 21900},
        "starting_people": 32,
        "stock": 100,
        "days_left": 5,
    },
    {
        "name": "Indoor Plant",
        "category": "Lifestyle",
        "image": "/images/plant.webp",
        "normal_price": 69900,
        "price_levels": {50: 39900, 10: 49900},
        "starting_people": 42,
        "stock": 100,
        "days_left": 10,
    },
    {
        "name": "Reed Diffuser Set",
        "category": "Lifestyle",
        "image": "/images/diffuser.webp",
        "normal_price": 89900,
        "price_levels": {50: 47900, 10: 64900},
        "starting_people": 19,
        "stock": 100,
        "days_left": 13,
    },
    {
        "name": "Beginner Ukulele",
        "category": "Lifestyle",
        "image": "/images/ukulele.webp",
        "normal_price": 249900,
        "price_levels": {50: 149900, 10: 189900},
        "starting_people": 26,
        "stock": 100,
        "days_left": 8,
    },
]


def seed_product(db: Session, sample: dict, now: datetime) -> None:
    """Creates or updates one product, its open deal and its price levels."""
    # Only the open round. Locked, so it can't be closed or ordered from meanwhile.
    deal = db.scalar(
        select(Deal)
        .join(Deal.product)
        .where(Product.name == sample["name"], Deal.closed_at.is_(None))
        .with_for_update(of=Deal)
    )
    if deal is not None:
        has_orders = db.scalar(select(Order.id).where(Order.deal_id == deal.id).limit(1))
        # If it ended just now, leave it for the website to close.
        if has_orders or not deal.is_open:
            return

    # Locked, so an admin can't change its normal price meanwhile.
    product = db.scalar(
        select(Product).where(Product.name == sample["name"]).with_for_update()
    )
    if product is None:
        product = Product(name=sample["name"])
        db.add(product)
    product.category = sample["category"]
    product.image = sample["image"]
    product.normal_price = sample["normal_price"]
    # Send this product to the database now, so ids follow the list order.
    db.flush()

    if deal is None:
        deal = Deal()
    deal.copy_product(product)
    deal.starting_people = sample["starting_people"]
    deal.stock = sample["stock"]
    deal.ends_at = now + timedelta(days=sample["days_left"])

    db.add(deal)
    db.flush()

    # Replace all the levels, in case an admin added other ones.
    db.execute(delete(PriceLevel).where(PriceLevel.deal_id == deal.id))
    db.add_all(
        PriceLevel(deal_id=deal.id, people=people, price=price)
        for people, price in sample["price_levels"].items()
    )


def seed(db: Session) -> None:
    # An ended deal must get its result, not a new timer. The website sends the
    # refunds this creates the next time someone visits.
    close_ended_deals(db)

    now = datetime.now(timezone.utc)
    for sample in SAMPLE_PRODUCTS:
        seed_product(db, sample, now)
    # Saves everything together. If anything failed above, nothing is saved.
    db.commit()


def main() -> None:
    # Makes sure the tables exist and are up to date.
    run_migrations(engine)

    with SessionLocal() as db:
        seed(db)

    print("Sample deals reset. Deals with orders were left as they are.")


if __name__ == "__main__":
    main()
