from datetime import datetime, timezone

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from app.models import Deal


class ApiModel(BaseModel):
    """Python uses normal_price, the JSON uses normalPrice."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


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
