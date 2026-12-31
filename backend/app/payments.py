"""Paying for an order. Works with any payment provider."""

from datetime import datetime, timezone
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.auth import CurrentUser
from app.closing import settle_deals
from app.database import get_db
from app.models import Deal, FailedPayment, Order, Payment
from app.orders import find_active_buyers
from app.providers import Provider
from app.providers.base import InvalidResult
from app.refunds import add_refund, send_pending_refunds
from app.schemas import OrderOut, PaymentStartOut, order_to_out

router = APIRouter(prefix="/api")

DbSession = Annotated[Session, Depends(get_db)]

# Why an order can't be paid, by its status.
CANNOT_PAY = {
    "paid": "This order is already paid",
    "expired": "This order wasn't paid in time. Please order again.",
    "refunded": "This order was refunded",
}


@router.post("/orders/{order_id}/payment")
def start_payment(
    order_id: int, user: CurrentUser, db: DbSession, provider: Provider
) -> PaymentStartOut:
    """Starts the payment for an order, or returns the one already started."""
    settle_deals(db, provider)

    # Locked, so opening the page twice can't start two payments.
    order = db.get(Order, order_id, with_for_update=True)
    if order is None or order.user_id != user.id:
        raise HTTPException(status_code=404, detail="Order not found")
    if order.current_status != "pending":
        raise HTTPException(status_code=409, detail=CANNOT_PAY[order.current_status])

    if order.payment is None:
        order.payment = Payment(
            provider=provider.name,
            reference=provider.start_payment(order.id, order.total_price),
            amount=order.total_price,
            status="created",
            created_at=datetime.now(timezone.utc),
        )
        db.commit()

    return PaymentStartOut(
        provider=order.payment.provider,
        reference=order.payment.reference,
        order=order_to_out(order),
    )


@router.post("/payments/confirm")
def confirm_payment(
    data: dict[str, Any], user: CurrentUser, db: DbSession, provider: Provider
) -> OrderOut:
    """Receives the provider's signed result. Safe to call again with the same one."""
    try:
        result = provider.read_result(data)
    except InvalidResult:
        raise HTTPException(status_code=400, detail="This payment can't be verified")

    settle_deals(db, provider)

    payment = db.scalar(select(Payment).where(Payment.reference == result.reference))
    if payment is None or payment.order.user_id != user.id:
        raise HTTPException(status_code=404, detail="Payment not found")
    if result.amount != payment.amount:
        raise HTTPException(status_code=400, detail="The amount paid is wrong")

    if result.succeeded:
        record_payment(db, payment, result.payment_id)
        send_pending_refunds(db, provider)
    else:
        record_failure(db, payment, result.payment_id)

    return order_to_out(payment.order)


def record_failure(db: Session, payment: Payment, provider_payment_id: str) -> None:
    """Keeps a record of a failed attempt. It never touches the order or payment."""
    db.execute(
        insert(FailedPayment)
        .values(
            payment_id=payment.id,
            provider_payment_id=provider_payment_id,
            created_at=datetime.now(timezone.utc),
        )
        # The same failure sent again is already recorded.
        .on_conflict_do_nothing(index_elements=["provider_payment_id"])
    )
    db.commit()


def record_payment(db: Session, payment: Payment, provider_payment_id: str) -> None:
    """Marks an order paid, or refunds it if the payment came too late."""
    order = payment.order
    # The same lock as placing an order and closing the deal. Repeated
    # confirmations also wait here.
    deal = db.get(Deal, order.deal_id, with_for_update=True, populate_existing=True)
    # Read these again: they may have changed while we waited.
    db.refresh(order)
    db.refresh(payment)

    if payment.status == "paid":
        db.rollback()  # already counted, so only release the lock
        return

    now = datetime.now(timezone.utc)
    payment.status = "paid"
    payment.provider_payment_id = provider_payment_id
    payment.paid_at = now

    # Once the timer has ended, no payment counts, even if the deal isn't closed yet.
    if deal.is_open and (
        order.current_status == "pending" or can_still_join(db, deal, order, now)
    ):
        order.status = "paid"
    else:
        order.status = "refunded"
        add_refund(payment, payment.amount, "late_payment")

    db.commit()


def can_still_join(db: Session, deal: Deal, order: Order, now: datetime) -> bool:
    """After the hold has run out: is there still a place for this order?"""
    buyers = find_active_buyers(db, deal, now)
    # They may have placed a newer order for this deal in the meantime.
    return order.user_id not in buyers and len(buyers) < deal.stock
