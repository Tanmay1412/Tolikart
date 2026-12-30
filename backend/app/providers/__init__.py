"""Chooses the payment provider. This is the only place that knows which one."""

from typing import Annotated

from fastapi import Depends

from app.config import settings
from app.providers.base import PaymentProvider
from app.providers.simulated import SimulatedProvider


def get_provider() -> PaymentProvider:
    secret = settings.payment_signing_secret
    return SimulatedProvider(secret.get_secret_value() if secret else None)


# Endpoints that need the provider take a parameter of this type.
Provider = Annotated[PaymentProvider, Depends(get_provider)]
