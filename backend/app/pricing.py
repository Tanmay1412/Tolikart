"""What a buyer pays when joining a deal. All amounts are in paise."""

from app.models import Deal

SHIPPING_PRICE = 4900  # the same for every order


def first_group_price(deal: Deal) -> int:
    """The price of the smallest group (10 people). Everyone pays this to join."""
    return min(deal.price_levels, key=lambda level: level.people).price


def group_price(deal: Deal, people: int) -> int | None:
    """The best price this many people unlock, or None below the first level."""
    reached = [level.price for level in deal.price_levels if people >= level.people]
    return min(reached, default=None)
