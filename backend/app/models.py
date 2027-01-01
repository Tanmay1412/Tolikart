from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, UniqueConstraint, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    """Every table class inherits from this, so SQLAlchemy knows about them all.

    Changing a table here also needs a migration (see migrations/versions).
    """


class User(Base):
    """A person with an account."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    email: Mapped[str] = mapped_column(unique=True)  # always lowercase
    password_hash: Mapped[str]
    is_admin: Mapped[bool] = mapped_column(default=False)


class LoginSession(Base):
    """One login on one browser. Logging out deletes it."""

    __tablename__ = "login_sessions"

    token_hash: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))  # UTC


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
    """One round of group buying for a product, with a timer.

    When it ends it's closed, and the product gets a new round (see closing.py).
    """

    __tablename__ = "deals"
    __table_args__ = (
        CheckConstraint("stock >= 0", name="deals_stock_check"),
        CheckConstraint(
            "result IN ('cancelled', 'first_price', 'lower_price')",
            name="deals_result_check",
        ),
        # The result is saved completely or not at all.
        CheckConstraint(
            "(closed_at IS NULL) = (result IS NULL)"
            " AND (closed_at IS NULL) = (final_people IS NULL)"
            " AND (final_price IS NOT NULL)"
            " = (result IS NOT NULL AND result <> 'cancelled')",
            name="deals_closed_check",
        ),
        # The database itself refuses a second open round.
        Index(
            "one_open_deal_per_product",
            "product_id",
            unique=True,
            postgresql_where=text("closed_at IS NULL"),
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    # Copied from the product when the deal is created (see copy_product), so
    # editing the product never changes this deal or its orders.
    product_name: Mapped[str]
    category: Mapped[str]
    image: Mapped[str]
    normal_price: Mapped[int]  # paise
    # A fixed sample number, so the demo doesn't look empty. It never changes when
    # someone pays: people joined = this + paid orders (see count_orders).
    # The column kept its old name, so the live site needs no table change.
    starting_people: Mapped[int] = mapped_column("people_joined")
    stock: Mapped[int]  # items in total, including the ones already ordered
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))  # UTC

    # Empty until the deal is closed. After that they never change.
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))  # UTC
    final_people: Mapped[int | None]
    result: Mapped[str | None]
    final_price: Mapped[int | None]  # paise, empty if the deal was cancelled

    product: Mapped["Product"] = relationship(back_populates="deals")
    # Largest group first, the same order the frontend uses.
    price_levels: Mapped[list["PriceLevel"]] = relationship(
        back_populates="deal", order_by="PriceLevel.people.desc()"
    )

    def copy_product(self, product: "Product") -> None:
        """Links the deal to its product and keeps a copy of the details."""
        self.product = product
        self.product_name = product.name
        self.category = product.category
        self.image = product.image
        self.normal_price = product.normal_price

    @property
    def is_open(self) -> bool:
        return self.closed_at is None and self.ends_at > datetime.now(timezone.utc)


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


class Order(Base):
    """One person's place in a deal, for one item."""

    __tablename__ = "orders"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'paid', 'expired', 'refunded')",
            name="orders_status_check",
        ),
        CheckConstraint(
            "delivery_status IS NULL OR (status = 'paid'"
            " AND delivery_status IN ('packed', 'shipped', 'delivered'))",
            name="orders_delivery_check",
        ),
        # The database itself refuses a second active order.
        Index(
            "one_active_order_per_user_and_deal",
            "user_id",
            "deal_id",
            unique=True,
            postgresql_where=text("status IN ('pending', 'paid')"),
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    deal_id: Mapped[int] = mapped_column(ForeignKey("deals.id"), index=True)
    status: Mapped[str]  # read current_status instead, it knows about the time limit

    # packed, shipped or delivered. Empty until an admin packs it.
    delivery_status: Mapped[str | None]

    # What this buyer pays, saved so later price changes don't affect it.
    item_price: Mapped[int]  # paise
    shipping_price: Mapped[int]  # paise

    name: Mapped[str]
    phone: Mapped[str]
    address: Mapped[str]
    pincode: Mapped[str]

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))  # UTC
    # An unpaid order holds its item until this time.
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))  # UTC

    deal: Mapped["Deal"] = relationship()
    payment: Mapped["Payment | None"] = relationship(back_populates="order")

    @property
    def total_price(self) -> int:
        return self.item_price + self.shipping_price

    @property
    def current_status(self) -> str:
        """A pending order counts as expired as soon as its time is up."""
        if self.status == "pending" and self.expires_at <= datetime.now(timezone.utc):
            return "expired"
        return self.status


class Payment(Base):
    """The payment for one order. A failed attempt can be retried on the same row."""

    __tablename__ = "payments"
    __table_args__ = (
        CheckConstraint("status IN ('created', 'paid')", name="payments_status_check"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), unique=True)
    provider: Mapped[str]
    reference: Mapped[str] = mapped_column(unique=True)  # from the provider
    # The provider's id for the money it took. Needed for refunds.
    provider_payment_id: Mapped[str | None] = mapped_column(unique=True)
    amount: Mapped[int]  # paise
    status: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))  # UTC
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))  # UTC

    order: Mapped["Order"] = relationship(back_populates="payment")
    refund: Mapped["Refund | None"] = relationship(back_populates="payment")


class FailedPayment(Base):
    """One failed attempt to pay. Only a record: it never changes the order."""

    __tablename__ = "failed_payments"

    id: Mapped[int] = mapped_column(primary_key=True)
    payment_id: Mapped[int] = mapped_column(ForeignKey("payments.id"), index=True)
    # unique: the same failure sent twice is recorded once.
    provider_payment_id: Mapped[str] = mapped_column(unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))  # UTC


class Refund(Base):
    """Money sent back for one payment, in full or in part."""

    __tablename__ = "refunds"
    __table_args__ = (
        CheckConstraint("amount > 0", name="refunds_amount_check"),
        CheckConstraint(
            "reason IN ('late_payment', 'deal_cancelled', 'price_drop')",
            name="refunds_reason_check",
        ),
        CheckConstraint("status IN ('pending', 'sent')", name="refunds_status_check"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    # unique: the database itself refuses a second refund for the same payment.
    payment_id: Mapped[int] = mapped_column(ForeignKey("payments.id"), unique=True)
    amount: Mapped[int]  # paise
    reason: Mapped[str]
    status: Mapped[str]
    provider_refund_id: Mapped[str | None] = mapped_column(unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))  # UTC

    payment: Mapped["Payment"] = relationship(back_populates="refund")
