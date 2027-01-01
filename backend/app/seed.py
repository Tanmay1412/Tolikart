"""Fills the database with the 8 sample products.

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
# price_levels maps group size to price.
# starting_people is a made-up number. Real paid orders are added on top of it.
# days_left is spread from 3 to 14 days, so the deals don't all end together.
SAMPLE_PRODUCTS = [
    {
        "name": "Wireless Earbuds",
        "category": "Electronics",
        "image": "/images/earbuds.svg",
        "normal_price": 249900,
        "price_levels": {50: 149900, 10: 179900},
        "starting_people": 34,
        "stock": 100,
        "days_left": 6,
    },
    {
        "name": "Smart Watch",
        "category": "Electronics",
        "image": "/images/smartwatch.svg",
        "normal_price": 399900,
        "price_levels": {50: 279900, 10: 319900},
        "starting_people": 58,
        "stock": 100,
        "days_left": 9,
    },
    {
        "name": "Running Sneakers",
        "category": "Fashion",
        "image": "/images/sneakers.svg",
        "normal_price": 199900,
        "price_levels": {50: 119900, 10: 149900},
        "starting_people": 21,
        "stock": 100,
        "days_left": 4,
    },
    {
        "name": "Travel Backpack",
        "category": "Fashion",
        "image": "/images/backpack.svg",
        "normal_price": 149900,
        "price_levels": {50: 89900, 10: 109900},
        "starting_people": 9,
        "stock": 100,
        "days_left": 12,
    },
    {
        "name": "Cookware Set",
        "category": "Home",
        "image": "/images/cookware.svg",
        "normal_price": 349900,
        "price_levels": {50: 229900, 10: 269900},
        "starting_people": 47,
        "stock": 100,
        "days_left": 11,
    },
    {
        "name": "Desk Lamp",
        "category": "Home",
        "image": "/images/lamp.svg",
        "normal_price": 99900,
        "price_levels": {50: 60000, 10: 80000},
        "starting_people": 112,
        "stock": 100,
        "days_left": 3,
    },
    {
        "name": "Face Serum",
        "category": "Beauty",
        "image": "/images/face-serum.svg",
        "normal_price": 79950,
        "price_levels": {50: 49950, 10: 59950},
        "starting_people": 15,
        "stock": 100,
        "days_left": 8,
    },
    {
        "name": "Hair Dryer",
        "category": "Beauty",
        "image": "/images/hair-dryer.svg",
        "normal_price": 179900,
        "price_levels": {50: 109900, 10: 134900},
        "starting_people": 63,
        "stock": 100,
        "days_left": 14,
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
