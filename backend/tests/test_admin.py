from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError

from app.main import app
from app.models import Deal, Order, Payment, PriceLevel, Product
from tests.helpers import (
    confirm,
    count,
    end_deal,
    let_hold_run_out,
    log_in_as,
    log_in_as_admin,
    my_orders,
    order,
    order_and_start,
    simulate,
)

PRODUCT = {
    "name": "Kettle",
    "category": "Home",
    "image": "/images/lamp.svg",
    "normalPrice": 150000,
}


def in_days(days):
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def terms(**changes):
    """A valid deal for the test lamp, whose normal price is ₹999."""
    return {
        "stock": 20,
        "endsAt": in_days(5),
        "priceLevels": [
            {"people": 10, "price": 90000},
            {"people": 50, "price": 70000},
        ],
        **changes,
    }


@pytest.fixture
def admin(client, db):
    """A second browser, logged in as an admin."""
    browser = TestClient(app)
    log_in_as_admin(browser, db)
    return browser


@pytest.fixture
def buy(client):
    """Returns a function: a new user orders from deal 1 and pays."""

    def buy_as(name):
        result = confirm(client, simulate(client, order_and_start(client, name)))
        assert result.json()["status"] == "paid"
        return result.json()["id"]

    return buy_as


# --- Who may come in ---

# Read from the app itself, so a route added later is tested too.
ADMIN_ROUTES = sorted(
    (method.upper(), path)
    for path, methods in app.openapi()["paths"].items()
    if path.startswith("/api/admin")
    for method in methods
)


def test_the_list_of_admin_routes():
    """There is no route to mark an order paid, change an amount or delete anything."""
    assert ADMIN_ROUTES == [
        ("GET", "/api/admin/deals"),
        ("GET", "/api/admin/deals/{deal_id}"),
        ("GET", "/api/admin/deals/{deal_id}/orders"),
        ("GET", "/api/admin/products"),
        ("POST", "/api/admin/deals"),
        ("POST", "/api/admin/products"),
        ("PUT", "/api/admin/deals/{deal_id}"),
        ("PUT", "/api/admin/orders/{order_id}/delivery"),
        ("PUT", "/api/admin/products/{product_id}"),
    ]


# Bodies that would work for an admin, so only the role can be what stops them.
BODIES = {
    ("POST", "/api/admin/products"): PRODUCT,
    ("PUT", "/api/admin/products/{product_id}"): PRODUCT,
    ("POST", "/api/admin/deals"): {"productId": 2, **terms()},
    ("PUT", "/api/admin/deals/{deal_id}"): terms(),
    ("PUT", "/api/admin/orders/{order_id}/delivery"): {"status": "packed"},
}


@pytest.mark.parametrize(("method", "path"), ADMIN_ROUTES)
def test_everyone_else_is_blocked(client, deal, db, method, path):
    url = path.format(deal_id=1, product_id=1, order_id=1)
    body = BODIES.get((method, path))
    before = list(db.execute(select(Product.name, Deal.stock, Deal.ends_at).join(Deal.product)))

    for json in (body, {}):  # also with a wrong body: the role is checked first
        client.cookies.clear()
        response = client.request(method, url, json=json)
        assert response.status_code == 401
        assert response.json() == {"detail": "Please log in"}

    log_in_as(client, "asha")
    for json in (body, {}):
        response = client.request(method, url, json=json)
        assert response.status_code == 403
        assert response.json() == {"detail": "Admins only"}

    assert list(db.execute(select(Product.name, Deal.stock, Deal.ends_at).join(Deal.product))) == before


def test_the_role_is_checked_on_every_request(admin, db):
    assert admin.get("/api/admin/products").status_code == 200

    db.execute(text("UPDATE users SET is_admin = false"))
    db.commit()

    # Same login, but no longer an admin.
    assert admin.get("/api/admin/products").status_code == 403


# --- Products ---


def test_add_list_and_edit_a_product(admin, deal):
    added = admin.post("/api/admin/products", json=PRODUCT)
    assert added.status_code == 201
    assert added.json() == {"id": 2, **PRODUCT, "openDealId": None}

    changed = {**PRODUCT, "name": "Big Kettle", "normalPrice": 160050}
    edited = admin.put("/api/admin/products/2", json=changed)
    assert edited.json() == {"id": 2, **changed, "openDealId": None}

    products = admin.get("/api/admin/products").json()
    assert [(p["name"], p["openDealId"]) for p in products] == [
        ("Test Lamp", 1),
        ("Big Kettle", None),
    ]


def test_product_names_are_unique(admin, deal):
    lamp = {**PRODUCT, "name": " Test Lamp "}
    assert admin.post("/api/admin/products", json=lamp).status_code == 409

    kettle = admin.post("/api/admin/products", json=PRODUCT).json()
    response = admin.put(f"/api/admin/products/{kettle['id']}", json=lamp)
    assert response.status_code == 409
    assert response.json() == {"detail": "A product with this name already exists"}


@pytest.mark.parametrize(
    "change",
    [
        {"name": " "},
        {"category": ""},
        {"image": "javascript:alert(1)"},
        {"image": "http://example.com/a.png"},
        {"normalPrice": 0},
        {"normalPrice": -100},
        {"normalPrice": 999.5},
        {"normalPrice": "99900"},
    ],
)
def test_bad_products_are_rejected(admin, db, change):
    response = admin.post("/api/admin/products", json={**PRODUCT, **change})

    assert response.status_code == 422
    assert count(db, Product) == 0


def test_normal_price_must_stay_above_the_open_deals_prices(admin, deal):
    """The lamp's deal starts at ₹800."""
    lamp = {**PRODUCT, "name": "Test Lamp"}
    response = admin.put("/api/admin/products/1", json={**lamp, "normalPrice": 80000})
    assert response.status_code == 422
    assert "below the normal price" in response.json()["detail"]

    response = admin.put("/api/admin/products/1", json={**lamp, "normalPrice": 80001})
    assert response.status_code == 200


# What a deal and an order show about the product.
NEW_LAMP = {
    "name": "Better Lamp",
    "category": "Office",
    "image": "/images/new-lamp.svg",
    "normalPrice": 120000,
}
OLD_LAMP = {
    "name": "Test Lamp",
    "category": "Home",
    "image": "/images/lamp.svg",
    "normalPrice": 99900,
}


def product_details(body):
    return {name: body[name] for name in OLD_LAMP}


def test_editing_a_product_changes_only_its_next_deal(admin, buy, client, deal, db):
    buy("asha")
    assert admin.put("/api/admin/products/1", json=NEW_LAMP).status_code == 200

    # The open deal and its order keep the old details, everywhere they're shown.
    assert product_details(client.get("/api/deals").json()[0]) == OLD_LAMP
    assert product_details(client.get("/api/deals/1").json()) == OLD_LAMP
    assert product_details(admin.get("/api/admin/deals/1").json()) == OLD_LAMP
    for orders in [my_orders(client), admin.get("/api/admin/deals/1/orders").json()]:
        assert (orders[0]["productName"], orders[0]["image"]) == (
            OLD_LAMP["name"],
            OLD_LAMP["image"],
        )

    # When it closes, the new round gets the new details and the old one doesn't.
    end_deal(db, deal)
    new, old = admin.get("/api/admin/deals").json()
    assert (new["id"], new["isOpen"]) == (2, True)
    assert product_details(new) == NEW_LAMP
    assert (old["id"], old["isOpen"]) == (1, False)
    assert product_details(old) == OLD_LAMP


def test_editing_a_product_never_changes_a_closed_deal(admin, buy, client, deal, db):
    buy("asha")
    end_deal(db, deal)
    before = client.get("/api/deals/1").json(), my_orders(client)
    assert before[0]["result"] is not None

    assert admin.put("/api/admin/products/1", json=NEW_LAMP).status_code == 200

    assert (client.get("/api/deals/1").json(), my_orders(client)) == before


def test_the_next_round_stays_below_a_lowered_normal_price(admin, client, deal, db):
    """The lowest price the product may get: one paisa above the deal's ₹800."""
    lower = {**OLD_LAMP, "normalPrice": 80001}
    assert admin.put("/api/admin/products/1", json=lower).status_code == 200

    # The deal still shows ₹999, but ₹900 would be too much for the next round.
    response = admin.put("/api/admin/deals/1", json=terms())
    assert response.status_code == 422
    assert "the product's new normal price" in response.json()["detail"]

    end_deal(db, deal)
    new = client.get("/api/deals").json()[0]
    assert (new["normalPrice"], new["firstGroupPrice"]) == (80001, 80000)


def test_a_raised_normal_price_does_not_loosen_the_open_deal(admin, deal):
    """The deal's own normal price is still ₹999."""
    assert admin.put("/api/admin/products/1", json=NEW_LAMP).status_code == 200

    too_high = terms(priceLevels=[{"people": 10, "price": 99900}])
    assert admin.put("/api/admin/deals/1", json=too_high).status_code == 422
    just_below = terms(priceLevels=[{"people": 10, "price": 99899}])
    assert admin.put("/api/admin/deals/1", json=just_below).status_code == 200


def test_unknown_ids(admin, deal):
    assert admin.put("/api/admin/products/9", json=PRODUCT).status_code == 404
    assert admin.get("/api/admin/deals/9").status_code == 404
    assert admin.put("/api/admin/deals/9", json=terms()).status_code == 404
    assert admin.get("/api/admin/deals/9/orders").status_code == 404
    new_deal = {"productId": 9, **terms()}
    assert admin.post("/api/admin/deals", json=new_deal).status_code == 404
    delivery = admin.put("/api/admin/orders/9/delivery", json={"status": "packed"})
    assert delivery.status_code == 404


# --- Creating and changing deals ---


def test_create_a_deal(admin, client):
    admin.post("/api/admin/products", json=PRODUCT)
    response = admin.post("/api/admin/deals", json={"productId": 1, **terms()})

    assert response.status_code == 201
    body = response.json()
    assert (body["stock"], body["totalOrders"], body["canEdit"]) == (20, 0, True)

    [shown] = client.get("/api/deals").json()
    assert shown["name"] == "Kettle"
    assert shown["peopleJoined"] == 0  # no made-up people
    assert shown["priceLevels"] == [
        {"people": 50, "price": 70000},
        {"people": 10, "price": 90000},
    ]
    assert shown["firstGroupPrice"] == 90000


def test_only_one_open_deal_per_product(admin, deal, db):
    response = admin.post("/api/admin/deals", json={"productId": 1, **terms()})

    assert response.status_code == 409
    assert response.json() == {"detail": "This product already has an open deal"}
    assert count(db, Deal) == 1


BAD_TERMS = {
    "ended": {"endsAt": in_days(-1)},
    "too far away": {"endsAt": in_days(366)},
    "no time zone": {"endsAt": "2030-01-01T12:00:00"},
    "no stock": {"stock": 0},
    "half an item": {"stock": 1.5},
    "no levels": {"priceLevels": []},
    "same price": {
        "priceLevels": [{"people": 10, "price": 80000}, {"people": 50, "price": 80000}]
    },
    "larger group pays more": {
        "priceLevels": [{"people": 10, "price": 60000}, {"people": 50, "price": 80000}]
    },
    "third level pays more, in any order": {
        "priceLevels": [
            {"people": 100, "price": 75000},
            {"people": 10, "price": 80000},
            {"people": 50, "price": 70000},
        ]
    },
    "same group size": {
        "priceLevels": [{"people": 10, "price": 80000}, {"people": 10, "price": 70000}]
    },
    "equal to the normal price": {"priceLevels": [{"people": 10, "price": 99900}]},
    "above the normal price": {"priceLevels": [{"people": 10, "price": 99901}]},
    "free": {"priceLevels": [{"people": 10, "price": 0}]},
    "not whole paise": {"priceLevels": [{"people": 10, "price": 800.5}]},
}


@pytest.mark.parametrize("change", BAD_TERMS.values(), ids=BAD_TERMS.keys())
def test_bad_deals_are_rejected(admin, deal, db, change):
    db.add(Product(name="Other", category="Home", image="/x.svg", normal_price=99900))
    db.commit()

    created = admin.post("/api/admin/deals", json={"productId": 2, **terms(**change)})
    edited = admin.put("/api/admin/deals/1", json=terms(**change))

    assert (created.status_code, edited.status_code) == (422, 422)
    assert count(db, Deal) == 1
    assert count(db, PriceLevel) == 2


def test_price_just_below_the_normal_price_is_allowed(admin, deal):
    levels = [{"people": 10, "price": 99899}]
    response = admin.put("/api/admin/deals/1", json=terms(priceLevels=levels))

    assert response.status_code == 200


def test_edit_a_deal_without_orders(admin, deal):
    levels = [
        {"people": 100, "price": 50000},
        {"people": 10, "price": 85000},
        {"people": 50, "price": 70000},
    ]
    new = terms(stock=9, priceLevels=levels)
    body = admin.put("/api/admin/deals/1", json=new).json()

    assert body["stock"] == 9
    assert datetime.fromisoformat(body["endsAt"]) == datetime.fromisoformat(new["endsAt"])
    assert body["priceLevels"] == [levels[0], levels[2], levels[1]]
    assert body["peopleJoined"] == 12  # the sample number stays


@pytest.mark.parametrize("status", ["pending", "expired", "paid", "refunded"])
def test_any_order_locks_the_deal(admin, client, deal, db, status):
    log_in_as(client, "asha")
    order(client)
    if status == "expired":
        let_hold_run_out(db)
    else:
        db.scalar(select(Order)).status = status
        db.commit()
    before = admin.get("/api/admin/deals/1").json()
    assert before["canEdit"] is False

    response = admin.put("/api/admin/deals/1", json=terms())

    assert response.status_code == 409
    assert response.json() == {"detail": "This deal has orders, so it can't be changed"}
    assert admin.get("/api/admin/deals/1").json() == before


def test_closed_deals_are_read_only(admin, deal, db):
    end_deal(db, deal)
    before = admin.get("/api/admin/deals/1").json()
    assert (before["result"], before["canEdit"]) == ("first_price", False)

    response = admin.put("/api/admin/deals/1", json=terms())

    assert response.status_code == 409
    assert admin.get("/api/admin/deals/1").json() == before


def test_list_shows_open_and_closed_deals(admin, buy, deal, db):
    buy("asha")
    end_deal(db, deal)

    deals = admin.get("/api/admin/deals").json()
    assert [
        (d["id"], d["result"], d["peopleJoined"], d["paidOrders"], d["totalOrders"])
        for d in deals
    ] == [(2, None, 12, 0, 0), (1, "first_price", 13, 1, 1)]


def test_first_order_and_edit_at_the_same_time(run_together, deal, db):
    """Either the order comes first and the edit is refused, or the buyer pays the
    new price. Never an order at the old price in a changed deal."""
    boss, asha = TestClient(app), TestClient(app)
    log_in_as_admin(boss, db)
    log_in_as(asha, "asha")

    edit, placed = run_together(
        [lambda: boss.put("/api/admin/deals/1", json=terms()), lambda: order(asha)]
    )

    assert placed.status_code == 201
    outcome = (edit.status_code, placed.json()["itemPrice"])
    assert outcome in [(409, 80000), (200, 90000)]


# --- Orders and delivery ---


def deliver(admin, order_id, status):
    return admin.put(f"/api/admin/orders/{order_id}/delivery", json={"status": status})


def test_see_the_orders_in_a_deal(admin, buy, client, deal):
    buy("asha")
    log_in_as(client, "ravi")
    order(client, name="Ravi K")

    orders = admin.get("/api/admin/deals/1/orders").json()
    assert [(o["id"], o["name"], o["status"]) for o in orders] == [
        (1, "Asha Rao", "paid"),
        (2, "Ravi K", "pending"),
    ]


def test_packed_shipped_delivered(admin, buy, client, deal, db):
    order_id = buy("asha")
    end_deal(db, deal)
    assert my_orders(client)[0]["deliveryStatus"] is None

    for status in ["packed", "shipped", "delivered"]:
        response = deliver(admin, order_id, status)
        assert response.status_code == 200
        assert response.json()["deliveryStatus"] == status
        assert my_orders(client)[0]["deliveryStatus"] == status  # the buyer sees it


@pytest.mark.parametrize(
    ("done", "wrong"),
    [
        ([], ["shipped", "delivered"]),
        (["packed"], ["packed", "delivered"]),
        (["packed", "shipped"], ["packed", "shipped"]),
        (["packed", "shipped", "delivered"], ["packed", "shipped", "delivered"]),
    ],
)
def test_steps_cannot_be_skipped_repeated_or_undone(admin, buy, deal, db, done, wrong):
    order_id = buy("asha")
    end_deal(db, deal)
    for status in done:
        assert deliver(admin, order_id, status).status_code == 200

    for status in wrong:
        assert deliver(admin, order_id, status).status_code == 409
    assert db.scalar(select(Order.delivery_status)) == (done[-1] if done else None)


def test_nothing_is_delivered_while_the_deal_is_open(admin, buy, deal, db):
    response = deliver(admin, buy("asha"), "packed")

    assert response.status_code == 409
    assert "after the deal closes successfully" in response.json()["detail"]
    assert db.scalar(select(Order.delivery_status)) is None


def test_nothing_is_delivered_from_a_cancelled_deal(admin, buy, deal, db):
    deal.starting_people = 1
    db.commit()
    order_id = buy("asha")
    end_deal(db, deal)

    assert deliver(admin, order_id, "packed").status_code == 409


def test_only_paid_orders_are_delivered(admin, client, deal, db):
    late = simulate(client, order_and_start(client, "asha"))
    end_deal(db, deal)
    assert deliver(admin, 1, "packed").json() == {
        "detail": "Only paid orders can be delivered"
    }

    confirm(client, late)  # too late, so it's refunded
    assert deliver(admin, 1, "packed").status_code == 409


def test_a_lower_price_still_gets_delivered(admin, buy, deal, db):
    deal.starting_people = 49
    db.commit()
    order_id = buy("asha")
    end_deal(db, deal)

    assert deliver(admin, order_id, "packed").json()["dealResult"] == "lower_price"


def test_admins_cannot_mark_orders_paid_or_change_amounts(admin, client, deal, db):
    log_in_as(client, "asha")
    order(client)
    before = admin.get("/api/admin/deals/1/orders").json()

    assert deliver(admin, 1, "paid").status_code == 422
    body = {"status": "packed", "itemPrice": 1, "totalPrice": 1, "orderStatus": "paid"}
    admin.put("/api/admin/orders/1/delivery", json=body)
    for method in ["DELETE", "PUT", "PATCH", "POST"]:
        assert admin.request(method, "/api/admin/orders/1", json=body).status_code == 404
        assert admin.request(method, "/api/orders/1", json=body).status_code == 404

    assert admin.get("/api/admin/deals/1/orders").json() == before
    assert count(db, Payment) == 0


def test_extra_amounts_in_a_delivery_are_ignored(admin, buy, deal, db):
    order_id = buy("asha")
    end_deal(db, deal)
    body = {"status": "packed", "itemPrice": 1, "shippingPrice": 0}
    response = admin.put(f"/api/admin/orders/{order_id}/delivery", json=body)

    assert response.status_code == 200
    assert (response.json()["itemPrice"], response.json()["totalPrice"]) == (80000, 84900)


def test_database_refuses_to_deliver_an_unpaid_order(client, deal, db):
    log_in_as(client, "asha")
    order(client)
    db.scalar(select(Order)).delivery_status = "packed"

    with pytest.raises(IntegrityError, match="orders_delivery_check"):
        db.commit()
    db.rollback()


def test_two_admins_packing_at_once_moves_one_step(run_together, deal, db):
    boss, asha = TestClient(app), TestClient(app)
    confirm(asha, simulate(asha, order_and_start(asha, "asha")))
    end_deal(db, deal)
    log_in_as_admin(boss, db)
    boss.get("/api/admin/deals")  # closes the deal

    responses = run_together([lambda: deliver(boss, 1, "packed")] * 2)

    assert sorted(r.status_code for r in responses) == [200, 409]
