"""Refunds, in two steps, so a crash can't lose one or send it twice.

1. add_refund saves the refund together with the order change that caused it.
2. send_pending_refunds asks the provider to send the money. If that fails, the
   refund stays pending and is tried again the next time.
"""

import logging
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Payment, Refund
from app.providers.base import PaymentProvider, ProviderError

logger = logging.getLogger(__name__)


def add_refund(payment: Payment, amount: int, reason: str) -> None:
    """Adds a refund, to be saved by the caller's commit. One per payment, ever.

    Call it only while holding the deal's lock.
    """
    if payment.status != "paid":
        raise ValueError("Only a paid payment can be refunded")
    if not 0 < amount <= payment.amount:
        raise ValueError("A refund can't be more than what was paid")
    if payment.refund is not None:
        raise ValueError("This payment already has a refund")

    payment.refund = Refund(
        amount=amount,
        reason=reason,
        status="pending",
        created_at=datetime.now(timezone.utc),
    )


def send_pending_refunds(db: Session, provider: PaymentProvider) -> None:
    """Sends every refund that hasn't been sent yet."""
    refunds = db.scalars(
        select(Refund)
        .where(Refund.status == "pending")
        .order_by(Refund.id)
        # Lock them. If another request is already sending one, leave it alone.
        .with_for_update(of=Refund, skip_locked=True)
    ).all()

    for refund in refunds:
        try:
            refund.provider_refund_id = provider.refund(
                refund.payment.provider_payment_id,
                refund.amount,
                # Always the same key for this refund. If the money was sent but
                # we never heard back, trying again doesn't send it twice.
                key=f"refund_{refund.id}",
            )
            refund.status = "sent"
        except ProviderError:
            logger.exception("Refund %s failed, it will be tried again", refund.id)

    db.commit()
