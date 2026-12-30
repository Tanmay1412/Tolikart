"""The buttons on the test payment page. A real provider would replace this file."""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import CurrentUser
from app.database import get_db
from app.models import Payment
from app.providers import Provider
from app.providers.simulated import SimulatedProvider
from app.schemas import SimulatedPayIn

router = APIRouter(prefix="/api/simulated-provider")


@router.post("/pay")
def simulate_payment(
    data: SimulatedPayIn,
    user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
    provider: Provider,
) -> dict[str, Any]:
    """Returns the signed result. It doesn't change the order: confirming does."""
    payment = db.scalar(select(Payment).where(Payment.reference == data.reference))
    if (
        payment is None
        or payment.order.user_id != user.id
        or not isinstance(provider, SimulatedProvider)
    ):
        raise HTTPException(status_code=404, detail="Payment not found")

    return provider.pay(payment.reference, payment.amount, data.succeed)
