from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.closing import close_ended_deals
from app.main import app
from app.models import Deal, Order, Payment, PriceLevel, Refund
from app.seed import SAMPLE_PRODUCTS, seed
from tests.helpers import (
    confirm,
    count,
    end_deal,
    log_in_as,
    my_orders,
    order,
    order_and_start,
    simulate,
    start,
)

# In every test: ₹800 from 10 people, ₹600 from 50 people, and ₹49 shipping.


def buy(client, name):
    """Logs in a new user, who orders and pays."""
    response = confirm(client, simulate(client, order_and_start(client, name)))
    assert response.json()["status"] == "paid"


def set_people(db, deal, people, paid_orders=1):
    """Makes the deal page show this many people, including the paid orders."""
    deal.starting_people = people - paid_orders
    db.commit()


# --- The three results, at their exact limits ---


@pytest.mark.parametrize(
    ("people", "result", "final_price", "status", "refund"),
    [
        (9, "cancelled", None, "refunded", (84900, "deal_cancelled")),
        (10, "first_price", 80000, "paid", None),
        (49, "first_price", 80000, "paid", None),
        (50, "lower_price", 60000, "paid", (20000, "price_drop")),
    ],
)
def test_results(client, deal, db, provider, people, result, final_price, status, refund):
    set_people(db, deal, people)
    buy(client, "asha")
    assert client.get("/api/deals/1").json()["peopleJoined"] == people
    end_deal(db, deal)

    body = client.get("/api/deals/1").json()
    assert body["isOpen"] is False
    assert body["peopleJoined"] == people
    assert (body["result"], body["finalPrice"]) == (result, final_price)

    mine = my_orders(client)[0]
    assert mine["status"] == status
    assert mine["totalPrice"] == 84900  # what was paid never changes
    assert (mine["dealResult"], mine["finalPrice"]) == (result, final_price)
    if refund:
        amount, reason = refund
        assert mine["refund"] == {"amount": amount, "reason": reason, "status": "sent"}
        assert [sent[1] for sent in provider.refunds] == [amount]
    else:
        assert mine["refund"] is None
        assert provider.refunds == []


def test_every_paid_order_is_refunded(client, deal, db, provider):
    set_people(db, deal, 5, paid_orders=3)
    for name in ["asha", "ravi", "meera"]:
        buy(client, name)
    end_deal(db, deal)
    client.get("/api/deals")

    assert set(db.scalars(select(Order.status))) == {"refunded"}
    assert [amount for _, amount, _ in provider.refunds] == [84900] * 3
    assert len({key for _, _, key in provider.refunds}) == 3


def test_the_best_of_several_levels_counts(client, deal, db):
    deal.price_levels.append(PriceLevel(people=100, price=50000))
    set_people(db, deal, 100)
    buy(client, "asha")  # as the 100th person, so at the 50-person price
    end_deal(db, deal)

    assert client.get("/api/deals/1").json()["finalPrice"] == 50000
    assert my_orders(client)[0]["totalPrice"] == 64900
    assert my_orders(client)[0]["refund"]["amount"] == 10000


def test_each_buyer_gets_back_only_what_they_overpaid(client, deal, db, provider):
    set_people(db, deal, 51, paid_orders=2)
    buy(client, "asha")  # the 50th person pays ₹800
    buy(client, "ravi")  # the 51st already pays ₹600
    ravis_order = my_orders(client)[0]
    end_deal(db, deal)
    client.get("/api/deals")

    paid = db.execute(select(Order.item_price, Order.status).order_by(Order.id)).all()
    assert [tuple(row) for row in paid] == [(80000, "paid"), (60000, "paid")]
    assert [amount for _, amount, _ in provider.refunds] == [20000]
    mine = my_orders(client)[0]
    assert (ravis_order["totalPrice"], mine["totalPrice"]) == (64900, 64900)
    assert (mine["dealResult"], mine["finalPrice"]) == ("lower_price", 60000)
    assert mine["refund"] is None


@pytest.mark.parametrize(
    ("people", "refund"), [(8, 84900), (30, None), (61, 20000), (200, 20000)]
)
def test_orders_from_the_old_price_rule_keep_their_amount(
    client, deal, db, provider, people, refund
):
    # Before, everyone was charged ₹800, however many people had joined.
    set_people(db, deal, 10)
    buy(client, "asha")
    set_people(db, deal, people)
    assert client.get("/api/deals/1").json()["joinPrice"] == (
        60000 if people >= 50 else 80000
    )
    assert my_orders(client)[0]["totalPrice"] == 84900

    end_deal(db, deal)
    mine = my_orders(client)[0]
    assert mine["totalPrice"] == 84900
    assert db.scalar(select(Order.item_price)) == 80000
    assert db.scalar(select(Payment.amount)) == 84900
    assert [amount for _, amount, _ in provider.refunds] == ([refund] if refund else [])


def test_the_result_never_changes(client, deal, db, provider):
    set_people(db, deal, 50)
    buy(client, "asha")
    end_deal(db, deal)
    first = client.get("/api/deals/1").json()
    closed_at = db.scalar(select(Deal.closed_at).where(Deal.id == 1))

    # Not even if the numbers it was worked out from change.
    deal.starting_people = 0
    db.scalar(select(Order)).status = "refunded"
    db.commit()
    client.get("/api/deals")

    assert client.get("/api/deals/1").json()["peopleJoined"] == 50
    assert client.get("/api/deals/1").json()["result"] == first["result"]
    assert db.scalar(select(Deal.closed_at).where(Deal.id == 1)) == closed_at
    assert len(provider.refunds) == 1


def test_open_deals_are_left_alone(client, deal, db):
    client.get("/api/deals")

    assert deal.closed_at is None
    assert count(db, Deal) == 1


# --- What closes a deal ---


@pytest.mark.parametrize(
    "request_something",
    [
        lambda client: client.get("/api/deals"),
        lambda client: client.get("/api/deals/1"),
        lambda client: client.get("/api/orders"),
        lambda client: order(client),
        lambda client: start(client, 1),
    ],
    ids=["deal list", "deal page", "my orders", "checkout", "payment page"],
)
def test_the_first_request_after_the_end_closes_the_deal(
    client, deal, db, request_something
):
    log_in_as(client, "asha")
    order(client)
    end_deal(db, deal)
    request_something(client)

    # Look in the database: asking the API would close it too.
    db.refresh(deal)
    assert deal.result == "first_price"
    assert db.scalar(select(Order)).status == "expired"  # not only on screen


def test_checkout_refuses_a_closed_deal(client, deal, db):
    log_in_as(client, "asha")
    end_deal(db, deal)

    assert order(client).status_code == 409
    assert order(client).json() == {"detail": "This deal has ended"}
    assert count(db, Order) == 0


# --- The next round ---


def test_a_new_round_opens(client, deal, db):
    end_deal(db, deal)
    before = datetime.now(timezone.utc)
    [new] = client.get("/api/deals").json()
    after = datetime.now(timezone.utc)

    assert new["id"] == 2
    assert new["isOpen"] is True
    assert (new["name"], new["peopleJoined"], new["stockLeft"]) == ("Test Lamp", 12, 5)
    assert new["priceLevels"] == client.get("/api/deals/1").json()["priceLevels"]
    ends_at = datetime.fromisoformat(new["endsAt"])
    assert before + timedelta(days=3) <= ends_at <= after + timedelta(days=14)


def test_buyers_can_join_the_new_round_and_keep_their_history(client, deal, db):
    buy(client, "asha")
    end_deal(db, deal)
    client.get("/api/deals")

    assert order(client, deal_id=2).status_code == 201
    assert [(o["dealId"], o["status"]) for o in my_orders(client)] == [
        (2, "pending"),
        (1, "paid"),
    ]
    # Paid orders of the old round don't count in the new one.
    assert client.get("/api/deals/2").json()["peopleJoined"] == 12


def test_database_refuses_a_second_open_round(deal, db):
    second = Deal(starting_people=1, stock=1, ends_at=deal.ends_at)
    second.copy_product(deal.product)
    db.add(second)
    with pytest.raises(IntegrityError, match="one_open_deal_per_product"):
        db.commit()
    db.rollback()


# --- Unpaid orders and late payments ---


def test_payment_after_closing_is_fully_refunded(client, deal, db, provider):
    result = simulate(client, order_and_start(client, "asha"))
    end_deal(db, deal)
    client.get("/api/deals")
    assert my_orders(client)[0]["status"] == "expired"

    body = confirm(client, result).json()
    assert body["status"] == "refunded"
    assert body["refund"] == {
        "amount": 84900,
        "reason": "late_payment",
        "status": "sent",
    }
    assert client.get("/api/deals/1").json()["peopleJoined"] == 12
    confirm(client, result)
    assert len(provider.refunds) == 1


# --- At exactly the same time ---


def test_two_visitors_close_a_deal_once(run_together, deal, db, provider):
    set_people(db, deal, 50)
    buyer, visitor = TestClient(app), TestClient(app)
    buy(buyer, "asha")
    end_deal(db, deal)

    responses = run_together(
        [lambda: visitor.get("/api/deals"), lambda: buyer.get("/api/orders")]
    )

    assert [r.status_code for r in responses] == [200, 200]
    assert count(db, Deal) == 2  # the closed one and one new round
    assert count(db, Refund) == 1
    assert len(provider.refunds) == 1
    assert my_orders(buyer)[0]["refund"]["status"] == "sent"


def test_payment_arriving_during_closing_is_refunded_once(
    run_together, deal, db, provider
):
    set_people(db, deal, 50, paid_orders=0)
    buyer, visitor = TestClient(app), TestClient(app)
    result = simulate(buyer, order_and_start(buyer, "asha"))
    end_deal(db, deal)

    responses = run_together(
        [lambda: visitor.get("/api/deals"), lambda: confirm(buyer, result)]
    )

    assert [r.status_code for r in responses] == [200, 200]
    mine = my_orders(buyer)[0]
    assert mine["status"] == "refunded"
    assert mine["refund"]["amount"] == 64900  # all they paid, at the 50-person price
    assert count(db, Deal) == 2
    assert [amount for _, amount, _ in provider.refunds] == [64900]


def test_payment_saved_just_before_closing_counts(run_together, deal, db, provider):
    """The payment got the lock first, so the closing has to wait and count it."""
    set_people(db, deal, 50)
    buyer, visitor = TestClient(app), TestClient(app)
    order_and_start(buyer, "asha")
    end_deal(db, deal)

    def payment_is_saved(session):
        payment = session.scalar(select(Payment))
        payment.status = "paid"
        payment.provider_payment_id = "pay_1"
        payment.order.status = "paid"

    run_together([lambda: visitor.get("/api/deals")], while_locked=payment_is_saved)

    assert visitor.get("/api/deals/1").json()["peopleJoined"] == 50
    assert my_orders(buyer)[0]["status"] == "paid"
    assert [amount for _, amount, _ in provider.refunds] == [20000]


# --- Refunds that fail ---


def test_failed_closing_refund_is_retried(client, deal, db, provider):
    set_people(db, deal, 50)
    buy(client, "asha")
    end_deal(db, deal)

    provider.is_down = True
    assert client.get("/api/deals").status_code == 200  # the site keeps working
    assert my_orders(client)[0]["refund"]["status"] == "pending"
    assert deal.result == "lower_price"

    provider.is_down = False
    TestClient(app).get("/api/deals")  # any visitor is enough
    assert db.scalar(select(Refund.status)) == "sent"
    client.get("/api/deals")
    assert count(db, Refund) == 1
    assert len(provider.refunds) == 1


def test_retry_uses_the_same_key_so_nobody_is_paid_twice(client, deal, db, provider):
    set_people(db, deal, 50)
    buy(client, "asha")
    end_deal(db, deal)

    provider.loses_answers = True
    client.get("/api/deals")
    provider.loses_answers = False
    client.get("/api/deals")

    assert len(provider.refunds) == 2  # asked twice, but it's the same request
    assert len(set(provider.refunds)) == 1
    assert db.scalar(select(Refund.status)) == "sent"


# --- The seed script ---


def snapshot(db, deal_id):
    row = db.get(Deal, deal_id, populate_existing=True)
    columns = {c.key: getattr(row, c.key) for c in Deal.__mapper__.column_attrs}
    return columns, [(level.people, level.price) for level in row.price_levels]


def test_seed_never_changes_a_closed_deal(db):
    seed(db)
    first = db.get(Deal, 1)
    first.starting_people = 77
    end_deal(db, first)
    close_ended_deals(db)
    before = snapshot(db, 1)
    assert before[0]["result"] == "lower_price"

    seed(db)
    seed(db)

    assert snapshot(db, 1) == before
    assert count(db, Deal) == len(SAMPLE_PRODUCTS) + 1
    open_deals = db.scalars(select(Deal).where(Deal.closed_at.is_(None))).all()
    assert len(open_deals) == len(SAMPLE_PRODUCTS)
    assert {d.starting_people for d in open_deals if d.product_id == 1} == {34}


def test_seed_never_changes_a_deal_with_orders(client, db):
    seed(db)
    order_and_start(client, "asha")
    deal = db.get(Deal, 1)
    deal.stock = 7
    deal.starting_people = 77
    db.commit()
    before = snapshot(db, 1)
    others = snapshot(db, 2)

    seed(db)

    assert snapshot(db, 1) == before
    assert snapshot(db, 2) != others  # nobody ordered this one, so its timer restarts


def test_seed_removes_price_levels_that_are_not_in_the_sample(db):
    seed(db)
    db.add(PriceLevel(deal_id=1, people=20, price=1))
    db.commit()

    seed(db)

    assert snapshot(db, 1)[1] == [(50, 149900), (10, 179900)]


def test_seed_resets_the_deals_copy_of_the_product_too(client, db):
    seed(db)
    deal = db.get(Deal, 1)
    deal.normal_price = 1
    deal.product_name = "Old name"
    db.commit()

    seed(db)

    earbuds = client.get("/api/deals/1").json()
    sample = SAMPLE_PRODUCTS[0]
    assert (earbuds["name"], earbuds["normalPrice"]) == (
        sample["name"],
        sample["normal_price"],
    )


def test_seed_closes_an_ended_deal_instead_of_reopening_it(client, deal, db, provider):
    deal.product.name = SAMPLE_PRODUCTS[0]["name"]
    set_people(db, deal, 9)
    buy(client, "asha")
    end_deal(db, deal)
    ended_at = deal.ends_at

    seed(db)

    db.refresh(deal)
    assert (deal.result, deal.ends_at) == ("cancelled", ended_at)
    # The refund is saved, and the website sends it on the next visit.
    assert db.scalar(select(Refund.status)) == "pending"
    assert my_orders(client)[0]["refund"]["status"] == "sent"
