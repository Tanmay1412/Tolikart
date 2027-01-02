"""What a buyer pays when joining a deal. All amounts are in paise."""

from app.models import Deal

SHIPPING_PRICE = 4900  # the same for every order


def first_group_price(deal: Deal) -> int:
    """The price of the smallest group (10 people)."""
    return min(deal.price_levels, key=lambda level: level.people).price


def group_price(deal: Deal, people: int) -> int | None:
    """The best price this many people unlock, or None below the first level."""
    reached = [level.price for level in deal.price_levels if people >= level.people]
    return min(reached, default=None)


def join_price(deal: Deal, people: int) -> int:
    """What the next buyer pays: the group price so far, or the first one below it.

    The group only grows, so the final price is never higher than this.
    """
    price = group_price(deal, people)
    return first_group_price(deal) if price is None else price
