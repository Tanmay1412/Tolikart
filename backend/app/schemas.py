from datetime import datetime, timezone
from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints
from pydantic.alias_generators import to_camel

from app.models import Deal, Order
from app.pricing import SHIPPING_PRICE, first_group_price


class ApiModel(BaseModel):
    """Python uses normal_price, the JSON uses normalPrice."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


# Spaces around it are removed and it's made lowercase before the check.
Email = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        to_lower=True,
        max_length=254,
        pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$",
    ),
]


class SignupIn(ApiModel):
    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
    ]
    email: Email
    password: Annotated[str, StringConstraints(min_length=8, max_length=128)]


class LoginIn(ApiModel):
    email: Email
    password: Annotated[str, StringConstraints(max_length=128)]


class UserOut(ApiModel):
    """What the frontend may know about a user. Never the password hash."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    is_admin: bool


class PriceLevelOut(ApiModel):
    people: int
    price: int  # paise


class DealOut(ApiModel):
    """One deal, with the field names the frontend uses."""

    id: int  # the deal's id, used in /deals/3
    name: str
    category: str
    image: str
    normal_price: int  # paise
    lowest_group_price: int  # paise
    price_levels: list[PriceLevelOut]  # largest group first
    # The sample starting number plus paid orders. Fixed once the deal is closed.
    people_joined: int
    ends_at: datetime  # UTC
    is_open: bool  # False once the timer has ended
    result: str | None  # cancelled, first_price or lower_price, once it's closed
    final_price: int | None  # paise, empty while open and if it was cancelled
    stock_left: int

    # What a buyer pays to join, in paise.
    first_group_price: int
    shipping_price: int
    total_price: int


def deal_to_out(deal: Deal, paid_orders: int, items_taken: int) -> DealOut:
    """Turns a Deal from the database into the shape we send as JSON."""
    item_price = first_group_price(deal)
    return DealOut(
        id=deal.id,
        name=deal.product.name,
        category=deal.product.category,
        image=deal.product.image,
        normal_price=deal.product.normal_price,
        lowest_group_price=min(level.price for level in deal.price_levels),
        # Already sorted by the relationship in models.py.
        price_levels=[
            PriceLevelOut(people=level.people, price=level.price)
            for level in deal.price_levels
        ],
        people_joined=(
            deal.starting_people + paid_orders
            if deal.final_people is None
            else deal.final_people
        ),
        ends_at=deal.ends_at.astimezone(timezone.utc),
        is_open=deal.is_open,
        result=deal.result,
        final_price=deal.final_price,
        stock_left=max(deal.stock - items_taken, 0),
        first_group_price=item_price,
        shipping_price=SHIPPING_PRICE,
        total_price=item_price + SHIPPING_PRICE,
    )


class OrderIn(ApiModel):
    """The checkout form. It has no price: the backend works that out."""

    deal_id: int
    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
    ]
    # An Indian mobile number, without +91.
    phone: Annotated[
        str, StringConstraints(strip_whitespace=True, pattern=r"^[6-9][0-9]{9}$")
    ]
    address: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=10, max_length=300)
    ]
    pincode: Annotated[
        str, StringConstraints(strip_whitespace=True, pattern=r"^[1-9][0-9]{5}$")
    ]


class RefundOut(ApiModel):
    amount: int  # paise
    reason: str  # late_payment, deal_cancelled or price_drop
    status: str  # pending or sent


class OrderOut(ApiModel):
    id: int
    deal_id: int
    product_name: str
    image: str
    status: str  # pending, paid, expired or refunded
    item_price: int  # paise
    shipping_price: int  # paise
    total_price: int  # paise
    name: str
    phone: str
    address: str
    pincode: str
    created_at: datetime  # UTC
    expires_at: datetime  # UTC
    refund: RefundOut | None
    # The deal's result, once it's closed.
    deal_result: str | None  # cancelled, first_price or lower_price
    final_price: int | None  # paise, for the item


def order_to_out(order: Order) -> OrderOut:
    """Turns an Order from the database into the shape we send as JSON."""
    refund = order.payment.refund if order.payment else None
    return OrderOut(
        id=order.id,
        deal_id=order.deal_id,
        product_name=order.deal.product.name,
        image=order.deal.product.image,
        status=order.current_status,
        item_price=order.item_price,
        shipping_price=order.shipping_price,
        total_price=order.total_price,
        name=order.name,
        phone=order.phone,
        address=order.address,
        pincode=order.pincode,
        created_at=order.created_at.astimezone(timezone.utc),
        expires_at=order.expires_at.astimezone(timezone.utc),
        refund=refund
        and RefundOut(amount=refund.amount, reason=refund.reason, status=refund.status),
        deal_result=order.deal.result,
        final_price=order.deal.final_price,
    )


class PaymentStartOut(ApiModel):
    provider: str  # tells the frontend which payment page to show
    reference: str
    order: OrderOut


class SimulatedPayIn(ApiModel):
    """Which button was pressed on the test payment page."""

    reference: str
    succeed: bool
