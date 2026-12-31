from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.main import app
from app.models import Deal, FailedPayment, Payment, PriceLevel, Refund
from app.providers import get_provider
from app.providers.base import ProviderError
from app.providers.simulated import SimulatedProvider
from app.refunds import add_refund, send_pending_refunds
from tests.helpers import (
    let_hold_run_out,
    log_in_as,
    order,
    people_joined,
    stock_left,
)


def start(client, order_id):
    return client.post(f"/api/orders/{order_id}/payment")


def simulate(client, reference, succeed=True):
    """Presses a button on the test payment page. Returns the signed result."""
    response = client.post(
        "/api/simulated-provider/pay", json={"reference": reference, "succeed": succeed}
    )
    assert response.status_code == 200
    return response.json()


def confirm(client, result):
    return client.post("/api/payments/confirm", json=result)


def order_and_start(client, name):
    """Logs in a new user, orders, and opens the payment page. Returns the reference."""
    log_in_as(client, name)
    order_id = order(client).json()["id"]
    return start(client, order_id).json()["reference"]


def my_orders(client):
    return client.get("/api/orders").json()


def count(db, table):
    return db.scalar(select(func.count()).select_from(table))


class CountingProvider(SimulatedProvider):
    """Remembers the refunds it was asked for, and can be told to fail."""

    def __init__(self):
        super().__init__("secret-for-tests")
        self.is_down = False
        self.refunds = []

    def refund(self, payment_id, amount, key):
        if self.is_down:
            raise ProviderError("down")
        self.refunds.append((payment_id, amount, key))
        return super().refund(payment_id, amount, key)


@pytest.fixture
def provider():
    """Replaces the provider from conftest.py in this file."""
    return CountingProvider()


# --- Paying ---


def test_successful_payment(client, deal, db):
    reference = order_and_start(client, "asha")
    response = confirm(client, simulate(client, reference))

    assert response.status_code == 200
    assert response.json()["status"] == "paid"
    assert response.json()["refund"] is None
    payment = db.scalar(select(Payment))
    assert (payment.status, payment.amount) == ("paid", 84900)


def test_pressing_pay_changes_nothing_until_it_is_confirmed(client, deal):
    reference = order_and_start(client, "asha")
    simulate(client, reference)

    assert my_orders(client)[0]["status"] == "pending"


def test_failed_payment_can_be_tried_again(client, deal):
    reference = order_and_start(client, "asha")

    failed = confirm(client, simulate(client, reference, succeed=False))
    assert failed.json()["status"] == "pending"

    paid = confirm(client, simulate(client, reference))
    assert paid.json()["status"] == "paid"


def test_every_failed_attempt_is_recorded_once(client, deal, db):
    reference = order_and_start(client, "asha")
    first = simulate(client, reference, succeed=False)
    second = simulate(client, reference, succeed=False)
    confirm(client, first)
    confirm(client, second)
    confirm(client, first)  # sent again

    failures = db.scalars(select(FailedPayment).order_by(FailedPayment.id)).all()
    assert [f.provider_payment_id for f in failures] == [
        first["paymentId"],
        second["paymentId"],
    ]
    assert {f.payment_id for f in failures} == {db.scalar(select(Payment.id))}


def test_forged_failure_is_not_recorded(client, deal, db):
    reference = order_and_start(client, "asha")
    failure = simulate(client, reference, succeed=False)

    assert confirm(client, {**failure, "paymentId": "fail_x"}).status_code == 400
    assert count(db, FailedPayment) == 0


@pytest.mark.parametrize("made_before_paying", [True, False])
def test_failure_never_changes_a_paid_order(client, deal, db, made_before_paying):
    reference = order_and_start(client, "asha")
    if made_before_paying:
        failure = simulate(client, reference, succeed=False)
    paid = confirm(client, simulate(client, reference)).json()
    paid_at = db.scalar(select(Payment.paid_at))
    if not made_before_paying:
        failure = simulate(client, reference, succeed=False)

    assert confirm(client, failure).json() == paid
    assert my_orders(client) == [paid]
    payment = db.scalar(select(Payment))
    assert (payment.status, payment.paid_at) == ("paid", paid_at)
    assert payment.provider_payment_id == f"pay_{reference}"
    assert count(db, FailedPayment) == 1
    assert count(db, Refund) == 0
    assert stock_left(client) == 4


def test_failure_does_not_extend_the_hold(client, deal, db):
    reference = order_and_start(client, "asha")
    before = my_orders(client)[0]["expiresAt"]
    confirm(client, simulate(client, reference, succeed=False))

    assert my_orders(client)[0]["expiresAt"] == before


def test_opening_the_payment_page_twice_starts_one_payment(client, deal, db):
    reference = order_and_start(client, "asha")

    assert start(client, 1).json()["reference"] == reference
    assert count(db, Payment) == 1


def test_only_unpaid_orders_in_time_can_start_a_payment(client, deal, db):
    reference = order_and_start(client, "asha")
    confirm(client, simulate(client, reference))
    assert start(client, 1).status_code == 409

    log_in_as(client, "ravi")
    order(client)
    let_hold_run_out(db)
    assert start(client, 2).status_code == 409


# --- Signatures ---


@pytest.mark.parametrize(
    "change",
    [
        {"status": "succeeded"},
        {"amount": 1},
        {"paymentId": "pay_other"},
        {"reference": "sim_other"},
        {"signature": "0" * 64},
        {"signature": "ü"},
        {"signature": None},
    ],
)
def test_changed_results_are_rejected(client, deal, change):
    reference = order_and_start(client, "asha")
    failure = simulate(client, reference, succeed=False)
    response = confirm(client, {**failure, **change})

    assert response.status_code == 400
    assert my_orders(client)[0]["status"] == "pending"


def test_unsigned_and_wrongly_signed_results_are_rejected(client, deal):
    reference = order_and_start(client, "asha")
    forged = SimulatedProvider("another secret").pay(reference, 84900, succeed=True)

    assert confirm(client, forged).status_code == 400
    assert confirm(client, {}).status_code == 400
    assert my_orders(client)[0]["status"] == "pending"


def test_signed_result_for_a_wrong_amount_is_rejected(client, deal, provider):
    reference = order_and_start(client, "asha")
    response = confirm(client, provider.pay(reference, 100, succeed=True))

    assert response.status_code == 400
    assert my_orders(client)[0]["status"] == "pending"


def test_payments_need_the_secret(client, deal):
    app.dependency_overrides[get_provider] = lambda: SimulatedProvider(None)
    log_in_as(client, "asha")
    order(client)
    response = start(client, 1)

    assert response.status_code == 503
    assert response.json() == {"detail": "Payments aren't available right now"}


# --- Other people ---


def test_strangers_cannot_touch_a_payment(client, deal):
    reference = order_and_start(client, "asha")
    result = simulate(client, reference)
    body = {"reference": reference, "succeed": True}

    log_in_as(client, "ravi")
    assert start(client, 1).status_code == 404
    assert client.post("/api/simulated-provider/pay", json=body).status_code == 404
    assert confirm(client, result).status_code == 404

    client.cookies.clear()
    assert start(client, 1).status_code == 401
    assert client.post("/api/simulated-provider/pay", json=body).status_code == 401
    assert confirm(client, result).status_code == 401


# --- Repeated confirmations ---


def test_repeated_confirmation_counts_once(client, deal, db):
    reference = order_and_start(client, "asha")
    result = simulate(client, reference)
    confirm(client, result)
    paid_at = db.scalar(select(Payment.paid_at))

    assert confirm(client, result).json()["status"] == "paid"
    assert db.scalar(select(Payment.paid_at)) == paid_at
    assert count(db, Payment) == 1
    assert stock_left(client) == 4


def test_two_confirmations_at_the_same_time_count_once(run_together, deal, db, provider):
    """The payment is late and the stock is gone, so counting twice would refund twice."""
    deal.stock = 1
    db.commit()
    asha, ravi = TestClient(app), TestClient(app)
    result = simulate(asha, order_and_start(asha, "asha"))
    let_hold_run_out(db)
    order_and_start(ravi, "ravi")

    responses = run_together([lambda: confirm(asha, result)] * 2)

    assert [r.status_code for r in responses] == [200, 200]
    assert {r.json()["status"] for r in responses} == {"refunded"}
    assert count(db, Refund) == 1
    assert len(provider.refunds) == 1


# --- People joined: the deal starts at 12, and only paid orders are added ---


def test_only_a_paid_order_adds_one_person(client, deal):
    reference = order_and_start(client, "asha")
    assert people_joined(client) == 12  # ordered, not paid

    confirm(client, simulate(client, reference, succeed=False))
    assert people_joined(client) == 12

    result = simulate(client, reference)
    confirm(client, result)
    confirm(client, result)  # sent again
    assert people_joined(client) == 13
    assert client.get("/api/deals").json()[0]["peopleJoined"] == 13


def test_expired_order_is_not_a_person_joined(client, deal, db):
    order_and_start(client, "asha")
    let_hold_run_out(db)

    assert people_joined(client) == 12


def test_refunded_order_is_not_a_person_joined(client, deal, db):
    late = simulate(client, order_and_start(client, "asha"))
    let_hold_run_out(db)
    deal.ends_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    db.commit()

    assert confirm(client, late).json()["status"] == "refunded"
    assert people_joined(client) == 12


def test_partly_refunded_buyer_still_counts(client, deal, db):
    """A price drop gives some money back, but the buyer keeps the item."""
    confirm(client, simulate(client, order_and_start(client, "asha")))
    add_refund(db.scalar(select(Payment)), 20000, "price_drop")
    db.commit()

    assert people_joined(client) == 13


def test_each_deal_counts_its_own_orders(client, deal, db):
    db.add(
        Deal(
            product=deal.product,
            starting_people=30,
            stock=5,
            ends_at=deal.ends_at,
            price_levels=[PriceLevel(people=10, price=80000)],
        )
    )
    db.commit()
    confirm(client, simulate(client, order_and_start(client, "asha")))

    deals = client.get("/api/deals").json()
    assert [d["peopleJoined"] for d in deals] == [13, 30]
    assert client.get("/api/deals/2").json()["peopleJoined"] == 30


def test_two_buyers_paying_at_the_same_time_both_count(run_together, deal, db):
    asha, ravi = TestClient(app), TestClient(app)
    asha_paid = simulate(asha, order_and_start(asha, "asha"))
    ravi_paid = simulate(ravi, order_and_start(ravi, "ravi"))

    responses = run_together(
        [lambda: confirm(asha, asha_paid), lambda: confirm(ravi, ravi_paid)]
    )

    assert [r.json()["status"] for r in responses] == ["paid", "paid"]
    assert people_joined(asha) == 14
    assert stock_left(asha) == 3


def test_same_payment_confirmed_twice_at_once_adds_one_person(run_together, deal, db):
    asha = TestClient(app)
    result = simulate(asha, order_and_start(asha, "asha"))

    responses = run_together([lambda: confirm(asha, result)] * 2)

    assert [r.json()["status"] for r in responses] == ["paid", "paid"]
    assert people_joined(asha) == 13


# --- Late payments ---


def test_late_payment_counts_if_an_item_is_left(client, deal, db):
    reference = order_and_start(client, "asha")
    let_hold_run_out(db)
    response = confirm(client, simulate(client, reference))

    assert response.json()["status"] == "paid"
    assert response.json()["refund"] is None


def test_late_payment_is_refunded_if_the_stock_is_gone(client, deal, db, provider):
    deal.stock = 1
    db.commit()
    asha, ravi = TestClient(app), TestClient(app)
    late = simulate(asha, order_and_start(asha, "asha"))
    let_hold_run_out(db)
    confirm(ravi, simulate(ravi, order_and_start(ravi, "ravi")))

    body = confirm(asha, late).json()
    assert body["status"] == "refunded"
    assert body["refund"] == {
        "amount": 84900,  # everything, including shipping
        "reason": "late_payment",
        "status": "sent",
    }

    # A repeat doesn't refund again, and Ravi keeps the item.
    assert confirm(asha, late).json() == body
    assert len(provider.refunds) == 1
    assert my_orders(ravi)[0]["status"] == "paid"
    assert stock_left(client) == 0


def test_late_payment_is_refunded_after_the_deal_ends(client, deal, db):
    late = simulate(client, order_and_start(client, "asha"))
    let_hold_run_out(db)
    deal.ends_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    db.commit()

    assert confirm(client, late).json()["status"] == "refunded"


def test_late_payment_is_refunded_if_the_buyer_ordered_again(client, deal, db):
    late = simulate(client, order_and_start(client, "asha"))
    let_hold_run_out(db)
    second = order(client).json()["id"]
    assert confirm(client, late).json()["status"] == "refunded"

    # The newer order isn't affected.
    reference = start(client, second).json()["reference"]
    assert confirm(client, simulate(client, reference)).json()["status"] == "paid"


def test_late_payment_and_new_buyer_compete_for_the_last_item(run_together, deal, db):
    deal.stock = 1
    db.commit()
    asha, ravi = TestClient(app), TestClient(app)
    late = simulate(asha, order_and_start(asha, "asha"))
    let_hold_run_out(db)
    log_in_as(ravi, "ravi")

    payment, new_order = run_together(
        [lambda: confirm(asha, late), lambda: order(ravi)]
    )

    outcome = (payment.json()["status"], new_order.status_code)
    assert outcome in [("paid", 409), ("refunded", 201)]


# --- Refunds ---


def test_failed_refund_is_tried_again(client, deal, db, provider):
    late = simulate(client, order_and_start(client, "asha"))
    let_hold_run_out(db)
    deal.ends_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    db.commit()

    provider.is_down = True
    assert confirm(client, late).json()["refund"]["status"] == "pending"

    provider.is_down = False
    assert my_orders(client)[0]["refund"]["status"] == "sent"
    my_orders(client)
    assert len(provider.refunds) == 1


def test_partial_refund(client, deal, db, provider):
    """What step 5 needs when the final price is lower."""
    confirm(client, simulate(client, order_and_start(client, "asha")))
    payment = db.scalar(select(Payment))
    add_refund(payment, 20000, "price_drop")
    db.commit()
    send_pending_refunds(db, provider, payment.order.user_id)

    body = my_orders(client)[0]
    assert body["status"] == "paid"
    assert body["refund"] == {"amount": 20000, "reason": "price_drop", "status": "sent"}

    with pytest.raises(ValueError, match="already has a refund"):
        add_refund(payment, 100, "price_drop")


@pytest.mark.parametrize("amount", [0, -1, 84901])
def test_refund_amount_must_make_sense(client, deal, db, amount):
    confirm(client, simulate(client, order_and_start(client, "asha")))

    with pytest.raises(ValueError, match="more than what was paid"):
        add_refund(db.scalar(select(Payment)), amount, "price_drop")


def test_unpaid_payment_cannot_be_refunded(client, deal, db):
    order_and_start(client, "asha")

    with pytest.raises(ValueError, match="Only a paid payment"):
        add_refund(db.scalar(select(Payment)), 100, "price_drop")
