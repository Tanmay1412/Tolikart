from datetime import datetime, timezone
from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints
from pydantic.alias_generators import to_camel

from app.models import Deal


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
    people_joined: int
    ends_at: datetime  # UTC


def deal_to_out(deal: Deal) -> DealOut:
    """Turns a Deal from the database into the shape we send as JSON."""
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
        people_joined=deal.people_joined,
        ends_at=deal.ends_at.astimezone(timezone.utc),
    )
