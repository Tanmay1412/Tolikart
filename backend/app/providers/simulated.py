"""A pretend payment provider. No real money moves.

It works like a real one: it signs each result with a secret, and the backend
only believes results with a correct signature.
"""

import hashlib
import hmac
import json
import secrets
from typing import Any

from app.providers.base import (
    InvalidResult,
    PaymentProvider,
    PaymentResult,
    ProviderError,
)


class SimulatedProvider(PaymentProvider):
    name = "simulated"

    def __init__(self, secret: str | None):
        self._secret = secret

    def start_payment(self, order_id: int, amount: int) -> str:
        self._get_secret()  # find out now, not after the buyer presses Pay
        return f"sim_{secrets.token_hex(12)}"

    def pay(self, reference: str, amount: int, succeed: bool) -> dict[str, Any]:
        """Plays the bank: returns a signed result, as the provider's page would."""
        # A reference can be paid only once, so a success always has the same id.
        # It can fail many times, so each failure has its own.
        payment_id = f"pay_{reference}" if succeed else f"fail_{secrets.token_hex(12)}"
        result = {
            "reference": reference,
            "paymentId": payment_id,
            "amount": amount,
            "status": "succeeded" if succeed else "failed",
        }
        return {**result, "signature": self._sign(result)}

    def read_result(self, data: dict[str, Any]) -> PaymentResult:
        signature = str(data.get("signature"))
        # compare_digest takes equally long wherever the difference is.
        if not hmac.compare_digest(
            self._sign(data).encode(), signature.encode(errors="replace")
        ):
            raise InvalidResult

        return PaymentResult(
            reference=data["reference"],
            payment_id=data["paymentId"],
            amount=data["amount"],
            succeeded=data["status"] == "succeeded",
        )

    def refund(self, payment_id: str, amount: int, key: str) -> str:
        return f"{payment_id}_{key}"  # the same key gives the same refund

    def _sign(self, data: dict[str, Any]) -> str:
        """Signs every field, so none of them can be changed."""
        fields = [data.get(k) for k in ("reference", "paymentId", "amount", "status")]
        message = json.dumps(fields).encode()
        return hmac.new(self._get_secret(), message, hashlib.sha256).hexdigest()

    def _get_secret(self) -> bytes:
        if not self._secret:
            raise ProviderError("PAYMENT_SIGNING_SECRET is not set")
        return self._secret.encode()
