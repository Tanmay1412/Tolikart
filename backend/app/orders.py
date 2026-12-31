"""Placing an order, and the list of someone's own orders."""

from datetime import datetime, timedelta, timezone
from typing import Annotated, NamedTuple

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.orm import Session, joinedload

from app.auth import CurrentUser
from app.database import get_db
from app.models import Deal, Order, Payment
from app.pricing import SHIPPING_PRICE, first_group_price
from app.providers import Provider
from app.refunds import send_pending_refunds
from app.schemas import OrderIn, OrderOut, order_to_out

# How long an unpaid order keeps its item.
HOLD_TIME = timedelta(minutes=15)

router = APIRouter(prefix="/api/orders")

DbSession = Annotated[Session, Depends(get_db)]


class OrderCounts(NamedTuple):
    """How many orders one deal has."""

    paid: int = 0  # these people have joined
    items_taken: int = 0  # paid, or unpaid but still within its time


def count_orders(db: Session, deal_id: int | None = None) -> dict[int, OrderCounts]:
    """Returns {deal id: counts}, for one deal or all. Deals without any are left out.

    The orders are counted every time and no total is saved, so the numbers can't
    drift. Stock also frees itself when the time is up, without a background job.
    """
    now = datetime.now(timezone.utc)
    query = (
        select(
            Order.deal_id,
            func.count().filter(Order.status == "paid"),
            func.count(),
        )
        .where(
            or_(
                Order.status == "paid",
                and_(Order.status == "pending", Order.expires_at > now),
            )
        )
        .group_by(Order.deal_id)
    )
    if deal_id is not None:
        query = query.where(Order.deal_id == deal_id)

    return {row[0]: OrderCounts(row[1], row[2]) for row in db.execute(query)}


def find_active_buyers(db: Session, deal: Deal, now: datetime) -> list[int]:
    """Returns the user id behind every item of this deal that is taken.

    Call it only while holding the deal's lock.
    """
    # Mark orders whose time is up, so the same person can order again.
    db.execute(
        update(Order)
        .where(
            Order.deal_id == deal.id,
            Order.status == "pending",
            Order.expires_at <= now,
        )
        .values(status="expired")
    )
    # Every order still pending or paid now holds an item.
    query = select(Order.user_id).where(
        Order.deal_id == deal.id, Order.status.in_(["pending", "paid"])
    )
    return list(db.scalars(query))


@router.post("", status_code=201)
def place_order(data: OrderIn, user: CurrentUser, db: DbSession) -> OrderOut:
    """Reserves one item for the logged-in user, waiting for payment."""
    # FOR UPDATE locks this deal until the commit. If two people order at the same
    # time, the second waits here, then sees the first one's order when counting.
    deal = db.get(Deal, data.deal_id, with_for_update=True)
    if deal is None:
        raise HTTPException(status_code=404, detail="Deal not found")

    # Read the clock after waiting for the lock, not before.
    now = datetime.now(timezone.utc)
    if deal.ends_at <= now:
        raise HTTPException(status_code=409, detail="This deal has ended")

    buyers = find_active_buyers(db, deal, now)
    if user.id in buyers:
        raise HTTPException(
            status_code=409, detail="You already have an order for this deal"
        )
    if len(buyers) >= deal.stock:
        raise HTTPException(status_code=409, detail="This deal is sold out")

    order = Order(
        user_id=user.id,
        deal=deal,
        status="pending",
        item_price=first_group_price(deal),
        shipping_price=SHIPPING_PRICE,
        name=data.name,
        phone=data.phone,
        address=data.address,
        pincode=data.pincode,
        created_at=now,
        # Nobody can pay after the deal ends, so don't hold the item longer than that.
        expires_at=min(now + HOLD_TIME, deal.ends_at),
    )
    db.add(order)
    db.commit()

    return order_to_out(order)


@router.get("")
def list_my_orders(
    user: CurrentUser, db: DbSession, provider: Provider
) -> list[OrderOut]:
    """Returns the logged-in user's own orders, newest first."""
    # Usually there are none. This retries any that failed before.
    send_pending_refunds(db, provider, user.id)

    query = (
        select(Order)
        .where(Order.user_id == user.id)
        .options(
            joinedload(Order.deal).joinedload(Deal.product),
            joinedload(Order.payment).joinedload(Payment.refund),
        )
        .order_by(Order.id.desc())
    )
    return [order_to_out(order) for order in db.scalars(query)]
