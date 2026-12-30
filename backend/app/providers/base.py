"""What the app needs from a payment provider.

To add a real one (such as Razorpay), write a class with these methods and
return it from get_provider. The order code doesn't change.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any


class ProviderError(Exception):
    """The provider can't be used right now."""


class InvalidResult(Exception):
    """The payment result wasn't signed by the provider, or was changed."""


@dataclass(frozen=True)
class PaymentResult:
    """A payment result whose signature has been checked."""

    reference: str  # what start_payment returned
    payment_id: str  # the provider's id for this attempt, different for each one
    amount: int  # paise
    succeeded: bool


class PaymentProvider(ABC):
    name: str

    @abstractmethod
    def start_payment(self, order_id: int, amount: int) -> str:
        """Tells the provider to expect a payment, and returns its reference.

        One reference can be paid only once.
        """

    @abstractmethod
    def read_result(self, data: dict[str, Any]) -> PaymentResult:
        """Checks the signature of a result, or raises InvalidResult."""

    @abstractmethod
    def refund(self, payment_id: str, amount: int, key: str) -> str:
        """Sends money back and returns the provider's refund id.

        Calling it again with the same key must not send the money twice.
        """
