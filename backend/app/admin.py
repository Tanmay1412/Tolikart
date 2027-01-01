"""The admin API: products, deals, and delivering orders.

There is nothing here to mark an order paid, change an amount or delete an order.
"""

from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from app.auth import get_admin_user
from app.closing import settle_deals
from app.database import get_db
from app.models import Deal, Order, Payment, PriceLevel, Product
from app.orders import count_orders
from app.providers import Provider
from app.schemas import (
    AdminDealOut,
    DealIn,
    DealTermsIn,
    DeliveryIn,
    OrderCounts,
    OrderOut,
    PriceLevelIn,
    ProductIn,
    ProductOut,
    deal_to_admin_out,
    order_to_out,
    product_to_out,
)

DbSession = Annotated[Session, Depends(get_db)]

LONGEST_DEAL = timedelta(days=365)

# What each delivery status can change to. It only moves forward, one step at a time.
NEXT_DELIVERY_STATUS = {None: "packed", "packed": "shipped", "shipped": "delivered"}


def settle_first(db: DbSession, provider: Provider) -> None:
    settle_deals(db, provider)


# These run before every route in this file, in this order. So a new route is
# protected too: 401 if nobody is logged in, 403 if they aren't an admin.
router = APIRouter(
    prefix="/api/admin", dependencies=[Depends(get_admin_user), Depends(settle_first)]
)


# --- Products ---


@router.get("/products")
def list_products(db: DbSession) -> list[ProductOut]:
    query = select(Product).options(selectinload(Product.deals)).order_by(Product.id)
    return [product_to_out(product) for product in db.scalars(query)]


@router.post("/products", status_code=201)
def add_product(data: ProductIn, db: DbSession) -> ProductOut:
    product = Product(**data.model_dump())
    db.add(product)
    save_product(db)
    return product_to_out(product)


@router.put("/products/{product_id}")
def edit_product(product_id: int, data: ProductIn, db: DbSession) -> ProductOut:
    """Changes the product for its next deals. Existing deals keep their own copy."""
    product = lock_product(db, product_id)

    # The next round reuses the open deal's price levels with the new normal price.
    open_deal = find_open_deal(db, product_id)
    if open_deal is not None:
        check_prices_below(
            data.normal_price,
            open_deal.price_levels,
            "The open deal's group prices must stay below the normal price,"
            " because the next deal uses them again",
        )

    for name, value in data.model_dump().items():
        setattr(product, name, value)
    save_product(db)
    return product_to_out(product)


def save_product(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        # The database allows each name once, even if two requests race.
        db.rollback()
        raise HTTPException(
            status_code=409, detail="A product with this name already exists"
        )


def lock_product(db: Session, product_id: int) -> Product:
    """Locks the product, so its normal price and its deal can't change separately.

    Closing a deal also takes this lock, to copy the product to the new round. Anything that
    needs both locks takes the deal's first, as closing does.
    """
    product = db.get(Product, product_id, with_for_update=True, populate_existing=True)
    if product is None:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


def find_open_deal(db: Session, product_id: int) -> Deal | None:
    return db.scalar(
        select(Deal)
        .where(Deal.product_id == product_id, Deal.closed_at.is_(None))
        .options(selectinload(Deal.price_levels))
        .execution_options(populate_existing=True)
    )


# --- Deals ---


@router.get("/deals")
def list_all_deals(db: DbSession) -> list[AdminDealOut]:
    """Returns open and closed deals, newest first."""
    query = (
        select(Deal)
        .options(selectinload(Deal.price_levels))
        .order_by(Deal.id.desc())
    )
    deals = db.scalars(query).all()

    counts = count_orders(db)
    totals = dict(
        db.execute(select(Order.deal_id, func.count()).group_by(Order.deal_id)).all()
    )
    return [
        deal_to_admin_out(
            deal, counts.get(deal.id, OrderCounts()), totals.get(deal.id, 0)
        )
        for deal in deals
    ]


@router.get("/deals/{deal_id}")
def get_any_deal(deal_id: int, db: DbSession) -> AdminDealOut:
    deal = db.get(Deal, deal_id)
    if deal is None:
        raise HTTPException(status_code=404, detail="Deal not found")
    return admin_out(db, deal)


@router.post("/deals", status_code=201)
def create_deal(data: DealIn, db: DbSession) -> AdminDealOut:
    product = lock_product(db, data.product_id)
    if find_open_deal(db, product.id) is not None:
        raise HTTPException(
            status_code=409, detail="This product already has an open deal"
        )
    check_terms(data, product.normal_price)

    deal = Deal(
        starting_people=0,  # only the sample deals start with a made-up number
        stock=data.stock,
        ends_at=data.ends_at,
        price_levels=[
            PriceLevel(people=level.people, price=level.price)
            for level in data.price_levels
        ],
    )
    deal.copy_product(product)
    db.add(deal)
    db.commit()
    # Read it again, so its price levels come back in order.
    return admin_out(db, deal)


@router.put("/deals/{deal_id}")
def edit_deal(deal_id: int, data: DealTermsIn, db: DbSession) -> AdminDealOut:
    """Changes a deal that nobody has ordered from yet."""
    # The same lock as placing an order, so an order can't slip in meanwhile.
    deal = db.get(Deal, deal_id, with_for_update=True, populate_existing=True)
    if deal is None:
        raise HTTPException(status_code=404, detail="Deal not found")
    if not deal.is_open:
        raise HTTPException(
            status_code=409, detail="This deal has ended, so it can't be changed"
        )
    if count_all_orders(db, deal.id) > 0:
        raise HTTPException(
            status_code=409, detail="This deal has orders, so it can't be changed"
        )
    check_terms(data, deal.normal_price)
    # The product may have a lower normal price by now. The next round gets that one.
    product = lock_product(db, deal.product_id)
    check_prices_below(
        product.normal_price,
        data.price_levels,
        "Every group price must also be below the product's new normal price,"
        " because the next deal uses them again",
    )

    deal.stock = data.stock
    deal.ends_at = data.ends_at
    db.execute(delete(PriceLevel).where(PriceLevel.deal_id == deal.id))
    db.add_all(
        PriceLevel(deal_id=deal.id, people=level.people, price=level.price)
        for level in data.price_levels
    )
    db.commit()
    return admin_out(db, deal)


def count_all_orders(db: Session, deal_id: int) -> int:
    """Every order counts here, even an expired or refunded one."""
    return db.scalar(select(func.count()).where(Order.deal_id == deal_id))


def admin_out(db: Session, deal: Deal) -> AdminDealOut:
    counts = count_orders(db, deal.id).get(deal.id, OrderCounts())
    return deal_to_admin_out(deal, counts, count_all_orders(db, deal.id))


def check_terms(terms: DealTermsIn, normal_price: int) -> None:
    """The rules every deal must follow. Answers 422 if one is broken."""
    now = datetime.now(timezone.utc)
    if terms.ends_at <= now:
        raise HTTPException(status_code=422, detail="The end time must be in the future")
    if terms.ends_at > now + LONGEST_DEAL:
        raise HTTPException(status_code=422, detail="A deal can last one year at most")

    levels = sorted(terms.price_levels, key=lambda level: level.people)
    for smaller, larger in zip(levels, levels[1:]):
        if smaller.people == larger.people:
            raise HTTPException(
                status_code=422, detail="Each price level needs a different group size"
            )
        if larger.price >= smaller.price:
            raise HTTPException(
                status_code=422, detail="A larger group must always get a lower price"
            )
    check_prices_below(
        normal_price, levels, "Every group price must be below the normal price"
    )


def check_prices_below(
    normal_price: int, levels: list[PriceLevel] | list[PriceLevelIn], message: str
) -> None:
    if any(level.price >= normal_price for level in levels):
        raise HTTPException(status_code=422, detail=message)


# --- Orders ---


@router.get("/deals/{deal_id}/orders")
def list_deal_orders(deal_id: int, db: DbSession) -> list[OrderOut]:
    if db.get(Deal, deal_id) is None:
        raise HTTPException(status_code=404, detail="Deal not found")

    query = (
        select(Order)
        .where(Order.deal_id == deal_id)
        .options(
            joinedload(Order.deal),
            joinedload(Order.payment).joinedload(Payment.refund),
        )
        .order_by(Order.id)
    )
    return [order_to_out(order) for order in db.scalars(query)]


@router.put("/orders/{order_id}/delivery")
def update_delivery(order_id: int, data: DeliveryIn, db: DbSession) -> OrderOut:
    """Moves a paid order to its next delivery step."""
    deal_id = db.scalar(select(Order.deal_id).where(Order.id == order_id))
    if deal_id is None:
        raise HTTPException(status_code=404, detail="Order not found")

    # The same lock as everything else that changes orders.
    deal = db.get(Deal, deal_id, with_for_update=True, populate_existing=True)
    order = db.get(Order, order_id, populate_existing=True)

    if deal.result not in ("first_price", "lower_price"):
        raise HTTPException(
            status_code=409,
            detail="Orders can only be delivered after the deal closes successfully",
        )
    if order.status != "paid":
        raise HTTPException(status_code=409, detail="Only paid orders can be delivered")
    if NEXT_DELIVERY_STATUS.get(order.delivery_status) != data.status:
        raise HTTPException(
            status_code=409,
            detail=f"This order is {order.delivery_status or 'not packed yet'},"
            f" so it can't be marked {data.status}",
        )

    order.delivery_status = data.status
    db.commit()
    return order_to_out(order)
