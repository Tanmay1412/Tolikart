"""What a buyer pays when joining a deal. All amounts are in paise."""

from app.models import Deal

SHIPPING_PRICE = 4900  # the same for every order


def first_group_price(deal: Deal) -> int:
    """The price of the smallest group (10 people). Everyone pays this to join."""
    return min(deal.price_levels, key=lambda level: level.people).price
