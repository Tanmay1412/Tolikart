from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    """Every table class inherits from this, so SQLAlchemy knows about them all."""


class Product(Base):
    """What is being sold."""

    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(unique=True)
    category: Mapped[str]
    image: Mapped[str]
    normal_price: Mapped[int]  # paise

    deals: Mapped[list["Deal"]] = relationship(back_populates="product")


class Deal(Base):
    """A group-buying offer for one product, with a timer."""

    __tablename__ = "deals"

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    people_joined: Mapped[int]  # temporary: later we'll count paid orders
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))  # UTC

    product: Mapped["Product"] = relationship(back_populates="deals")
    # Largest group first, the same order the frontend uses.
    price_levels: Mapped[list["PriceLevel"]] = relationship(
        back_populates="deal", order_by="PriceLevel.people.desc()"
    )


class PriceLevel(Base):
    """The price once a deal has this many people."""

    __tablename__ = "price_levels"
    # A deal can't have two prices for the same group size.
    __table_args__ = (UniqueConstraint("deal_id", "people"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    deal_id: Mapped[int] = mapped_column(ForeignKey("deals.id"))
    people: Mapped[int]
    price: Mapped[int]  # paise

    deal: Mapped["Deal"] = relationship(back_populates="price_levels")
