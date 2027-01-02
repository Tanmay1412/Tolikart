from datetime import datetime, timezone
from typing import Annotated, Literal, NamedTuple

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StringConstraints
from pydantic.alias_generators import to_camel

from app.models import Deal, Order, Product
from app.pricing import SHIPPING_PRICE, group_price, join_price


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
    # The price the group has reached so far, or the final price once it's closed.
    # Empty below the first level, and if the deal was cancelled.
    current_price: int | None  # paise
    stock_left: int

    # What a buyer pays to join now, in paise. The site shows this price everywhere.
    join_price: int
    shipping_price: int
    total_price: int


class OrderCounts(NamedTuple):
    """How many orders one deal has. count_orders in orders.py fills it in."""

    paid: int = 0  # these people have joined
    items_taken: int = 0  # paid, or unpaid but still within its time


def deal_to_out(deal: Deal, paid_orders: int, items_taken: int) -> DealOut:
    """Turns a Deal from the database into the shape we send as JSON."""
    people_joined = (
        deal.starting_people + paid_orders
        if deal.final_people is None
        else deal.final_people
    )
    item_price = join_price(deal, people_joined)
    return DealOut(
        id=deal.id,
        # The deal's own copy, not the product's details today.
        name=deal.product_name,
        category=deal.category,
        image=deal.image,
        normal_price=deal.normal_price,
        lowest_group_price=min(level.price for level in deal.price_levels),
        # Already sorted by the relationship in models.py.
        price_levels=[
            PriceLevelOut(people=level.people, price=level.price)
            for level in deal.price_levels
        ],
        people_joined=people_joined,
        ends_at=deal.ends_at.astimezone(timezone.utc),
        is_open=deal.is_open,
        result=deal.result,
        final_price=deal.final_price,
        current_price=(
            group_price(deal, people_joined)
            if deal.closed_at is None
            else deal.final_price
        ),
        stock_left=max(deal.stock - items_taken, 0),
        join_price=item_price,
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
    delivery_status: str | None  # packed, shipped or delivered


def order_to_out(order: Order) -> OrderOut:
    """Turns an Order from the database into the shape we send as JSON."""
    refund = order.payment.refund if order.payment else None
    return OrderOut(
        id=order.id,
        deal_id=order.deal_id,
        product_name=order.deal.product_name,
        image=order.deal.image,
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
        delivery_status=order.delivery_status,
    )


class PaymentStartOut(ApiModel):
    provider: str  # tells the frontend which payment page to show
    reference: str
    order: OrderOut


class SimulatedPayIn(ApiModel):
    """Which button was pressed on the test payment page."""

    reference: str
    succeed: bool


# --- The admin page ---

# strict: 800.5 or "800" is refused instead of being turned into a whole number.
Paise = Annotated[int, Field(strict=True, gt=0, le=100_000_000)]  # up to ₹10 lakh
Count = Annotated[int, Field(strict=True, gt=0, le=100_000)]


class ProductIn(ApiModel):
    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
    ]
    category: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)
    ]
    # One of our own images, or a link to one.
    image: Annotated[
        str,
        StringConstraints(
            strip_whitespace=True, max_length=500, pattern=r"^(/images/|https://)\S+$"
        ),
    ]
    normal_price: Paise


class ProductOut(ApiModel):
    id: int
    name: str
    category: str
    image: str
    normal_price: int  # paise
    open_deal_id: int | None


def product_to_out(product: Product) -> ProductOut:
    return ProductOut(
        id=product.id,
        name=product.name,
        category=product.category,
        image=product.image,
        normal_price=product.normal_price,
        open_deal_id=next(
            (deal.id for deal in product.deals if deal.closed_at is None), None
        ),
    )


class PriceLevelIn(ApiModel):
    people: Count
    price: Paise


class DealTermsIn(ApiModel):
    """What can be changed until the first order. admin.py checks the rules."""

    stock: Count
    ends_at: AwareDatetime
    price_levels: Annotated[list[PriceLevelIn], Field(min_length=1, max_length=10)]


class DealIn(DealTermsIn):
    product_id: int


class AdminDealOut(DealOut):
    product_id: int
    stock: int  # in total, including items already ordered
    paid_orders: int
    total_orders: int  # including unpaid, expired and refunded ones
    can_edit: bool


def deal_to_admin_out(
    deal: Deal, counts: OrderCounts, total_orders: int
) -> AdminDealOut:
    return AdminDealOut(
        **deal_to_out(deal, *counts).model_dump(),
        product_id=deal.product_id,
        stock=deal.stock,
        paid_orders=counts.paid,
        total_orders=total_orders,
        can_edit=deal.is_open and total_orders == 0,
    )


class DeliveryIn(ApiModel):
    status: Literal["packed", "shipped", "delivered"]
