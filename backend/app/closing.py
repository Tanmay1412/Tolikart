"""Closing deals whose timer has ended.

There is no background job: the first request after the end closes the deal.
"""

import random
from datetime import datetime, timedelta, timezone

from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload

from app.models import Deal, Order, Payment, PriceLevel, Product
from app.pricing import first_group_price, group_price
from app.providers.base import PaymentProvider
from app.refunds import add_refund, send_pending_refunds

# A new round lasts a random number of days between these two.
SHORTEST_ROUND = 3
LONGEST_ROUND = 14


def settle_deals(db: Session, provider: PaymentProvider) -> None:
    """Closes ended deals, then sends refunds that are still waiting.

    Every deal, order and payment endpoint calls this first. Usually there is
    nothing to do, and it only runs two small queries.
    """
    close_ended_deals(db)
    # Also retries refunds that failed during an earlier request.
    send_pending_refunds(db, provider)


def close_ended_deals(db: Session) -> None:
    """Closes every deal whose timer has ended, each in its own commit."""
    ended = select(Deal.id).where(
        Deal.closed_at.is_(None), Deal.ends_at <= datetime.now(timezone.utc)
    )
    for deal_id in db.scalars(ended.order_by(Deal.id)).all():
        # The same lock as orders and payments. If many visitors arrive at once,
        # one closes the deal, and the others wait here and find it closed.
        deal = db.get(Deal, deal_id, with_for_update=True, populate_existing=True)
        if deal.closed_at is None and not deal.is_open:
            close_deal(db, deal)
        db.commit()  # saves everything together and releases the lock


def close_deal(db: Session, deal: Deal) -> None:
    """Saves the result, creates the refunds and opens the next round.

    Call it only while holding the deal's lock, and commit afterwards.
    """
    now = datetime.now(timezone.utc)
    paid_orders = db.scalars(
        select(Order)
        .where(Order.deal_id == deal.id, Order.status == "paid")
        .options(joinedload(Order.payment).joinedload(Payment.refund))
        # Read them again: they may have changed while we waited for the lock.
        .execution_options(populate_existing=True)
    ).all()

    people = deal.starting_people + len(paid_orders)
    price = group_price(deal, people)

    deal.closed_at = now
    deal.final_people = people
    deal.final_price = price
    if price is None:
        deal.result = "cancelled"
    elif price == first_group_price(deal):
        deal.result = "first_price"
    else:
        deal.result = "lower_price"

    db.execute(
        update(Order)
        .where(Order.deal_id == deal.id, Order.status == "pending")
        .values(status="expired")
    )

    for order in paid_orders:
        if price is None:
            order.status = "refunded"
            # Everything, including shipping.
            add_refund(order.payment, order.payment.amount, "deal_cancelled")
        elif order.item_price > price:
            add_refund(order.payment, order.item_price - price, "price_drop")

    # Save the closing first: a product can have only one open round.
    db.flush()
    # Locked, so an admin can't edit the product while its details are copied.
    product = db.get(
        Product, deal.product_id, with_for_update=True, populate_existing=True
    )
    db.add(next_round(deal, product, now))


def next_round(deal: Deal, product: Product, now: datetime) -> Deal:
    """A new deal with the product's details today. The old one stays as history."""
    days = random.randint(SHORTEST_ROUND, LONGEST_ROUND)
    new_deal = Deal(
        starting_people=deal.starting_people,
        stock=deal.stock,
        ends_at=now + timedelta(days=days),
        price_levels=[
            PriceLevel(people=level.people, price=level.price)
            for level in deal.price_levels
        ],
    )
    new_deal.copy_product(product)
    return new_deal
