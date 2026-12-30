import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.main import app
from app.models import Deal, Order

DELIVERY = {
    "name": "Asha Rao",
    "phone": "9876543210",
    "address": "12 MG Road, Indiranagar, Bengaluru",
    "pincode": "560038",
}


def log_in_as(client, name):
    """Signs up a new user. The client is then logged in as them."""
    client.cookies.clear()
    account = {
        "name": name,
        "email": f"{name}@example.com",
        "password": "correct horse",
    }
    assert client.post("/api/auth/signup", json=account).status_code == 201


def order(client, deal_id=1, **changes):
    return client.post(
        "/api/orders", json={"dealId": deal_id, **DELIVERY, **changes}
    )


def stock_left(client):
    return client.get("/api/deals/1").json()["stockLeft"]


def let_hold_run_out(db):
    """Moves the newest order's time limit into the past."""
    newest = db.scalar(select(Order).order_by(Order.id.desc()))
    newest.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    db.commit()


def test_order_uses_the_first_group_price_plus_shipping(client, deal):
    log_in_as(client, "asha")
    response = order(client)

    assert response.status_code == 201
    body = response.json()
    assert body["itemPrice"] == 80000  # not 60000, the 50-person price
    assert body["shippingPrice"] == 4900
    assert body["totalPrice"] == 84900
    assert body["status"] == "pending"
    assert {key: body[key] for key in DELIVERY} == DELIVERY


def test_prices_sent_by_the_browser_are_ignored(client, deal):
    log_in_as(client, "asha")
    response = order(client, itemPrice=1, shippingPrice=0, totalPrice=1, status="paid")

    assert response.json()["totalPrice"] == 84900
    assert response.json()["status"] == "pending"


def test_orders_need_login(client, deal):
    assert order(client).status_code == 401
    assert client.get("/api/orders").status_code == 401


def test_unknown_deal(client):
    log_in_as(client, "asha")

    assert order(client, deal_id=999).status_code == 404


@pytest.mark.parametrize(
    "change",
    [
        {"name": "  "},
        {"phone": "12345"},
        {"phone": "1234567890"},
        {"address": "short"},
        {"pincode": "012345"},
        {"pincode": "5600"},
    ],
)
def test_bad_delivery_details_are_rejected(client, deal, change):
    log_in_as(client, "asha")

    assert order(client, **change).status_code == 422


def test_no_orders_after_the_deal_ends(client, deal, db):
    deal.ends_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    db.commit()
    log_in_as(client, "asha")
    response = order(client)

    assert response.status_code == 409
    assert response.json() == {"detail": "This deal has ended"}
    assert client.get("/api/deals/1").json()["isOpen"] is False


def test_item_is_held_for_15_minutes(client, deal):
    log_in_as(client, "asha")
    body = order(client).json()

    held_for = datetime.fromisoformat(body["expiresAt"]) - datetime.fromisoformat(
        body["createdAt"]
    )
    assert held_for == timedelta(minutes=15)


def test_hold_never_outlasts_the_deal(client, deal, db):
    deal.ends_at = datetime.now(timezone.utc) + timedelta(minutes=5)
    db.commit()
    log_in_as(client, "asha")

    expires_at = datetime.fromisoformat(order(client).json()["expiresAt"])
    assert expires_at == deal.ends_at


@pytest.mark.parametrize("status", ["pending", "paid"])
def test_one_active_order_per_deal(client, deal, db, status):
    log_in_as(client, "asha")
    order(client)
    db.scalar(select(Order)).status = status
    db.commit()
    response = order(client)

    assert response.status_code == 409
    assert response.json() == {"detail": "You already have an order for this deal"}


def test_database_refuses_a_second_active_order(client, deal, db):
    log_in_as(client, "asha")
    order(client)
    first = db.scalar(select(Order))
    columns = [c.name for c in Order.__table__.columns if c.name != "id"]
    db.add(Order(**{name: getattr(first, name) for name in columns}))

    with pytest.raises(IntegrityError, match="one_active_order_per_user_and_deal"):
        db.commit()
    db.rollback()


def test_unpaid_order_releases_its_item(client, deal, db):
    deal.stock = 1
    db.commit()
    log_in_as(client, "asha")
    order(client)
    assert stock_left(client) == 0

    log_in_as(client, "ravi")
    assert order(client).json() == {"detail": "This deal is sold out"}

    let_hold_run_out(db)
    assert stock_left(client) == 1
    assert order(client).status_code == 201
    assert stock_left(client) == 0


def test_paid_order_keeps_its_item(client, deal, db):
    log_in_as(client, "asha")
    order(client)
    db.scalar(select(Order)).status = "paid"
    let_hold_run_out(db)

    assert stock_left(client) == 4
    assert client.get("/api/orders").json()[0]["status"] == "paid"


def test_can_order_again_after_the_hold_runs_out(client, deal, db):
    log_in_as(client, "asha")
    order(client)
    let_hold_run_out(db)
    assert client.get("/api/orders").json()[0]["status"] == "expired"

    assert order(client).status_code == 201
    statuses = [row["status"] for row in client.get("/api/orders").json()]
    assert statuses == ["pending", "expired"]  # newest first


def test_users_only_see_their_own_orders(client, deal):
    log_in_as(client, "asha")
    order(client)
    assert client.get("/api/orders").json()[0]["productName"] == "Test Lamp"

    log_in_as(client, "ravi")
    assert client.get("/api/orders").json() == []


# --- Two orders at exactly the same time ---


@pytest.fixture
def order_together(db, deal, test_engine):
    """Returns a function that sends one order from each client at the same time."""

    # Like the real server: every request has its own database connection.
    def separate_sessions():
        with Session(test_engine) as session:
            yield session

    def run(clients):
        with ThreadPoolExecutor(len(clients)) as pool:
            with Session(test_engine) as blocker:
                # Hold the deal's lock, so every order has to stop and wait for it.
                blocker.get(Deal, deal.id, with_for_update=True)
                results = [pool.submit(order, client) for client in clients]
                wait_until_blocked(len(clients))
                # Leaving this block releases the lock: now they really compete.
            return [result.result(timeout=20) for result in results]

    def wait_until_blocked(count):
        waiting = text(
            "SELECT count(*) FROM pg_stat_activity"
            " WHERE datname = current_database() AND wait_event_type = 'Lock'"
        )
        for _ in range(100):
            with test_engine.connect() as connection:
                if connection.scalar(waiting) == count:
                    return
            time.sleep(0.05)
        pytest.fail("The orders never waited for the deal's lock")

    app.dependency_overrides[get_db] = separate_sessions
    yield run
    app.dependency_overrides.clear()


def test_two_buyers_cannot_both_get_the_last_item(order_together, deal, db):
    deal.stock = 1
    db.commit()
    asha, ravi = TestClient(app), TestClient(app)
    log_in_as(asha, "asha")
    log_in_as(ravi, "ravi")

    responses = order_together([asha, ravi])

    assert sorted(r.status_code for r in responses) == [201, 409]
    loser = max(responses, key=lambda r: r.status_code)
    assert loser.json() == {"detail": "This deal is sold out"}
    assert db.scalar(select(func.count()).select_from(Order)) == 1


def test_double_click_makes_one_order(order_together, db):
    first_tab, second_tab = TestClient(app), TestClient(app)
    log_in_as(first_tab, "asha")
    second_tab.cookies = first_tab.cookies

    responses = order_together([first_tab, second_tab])

    assert sorted(r.status_code for r in responses) == [201, 409]
    assert db.scalar(select(func.count()).select_from(Order)) == 1
