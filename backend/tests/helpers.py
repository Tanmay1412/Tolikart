"""Things several test files do."""

from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.models import Order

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


def people_joined(client):
    return client.get("/api/deals/1").json()["peopleJoined"]


def let_hold_run_out(db):
    """Moves the newest order's time limit into the past."""
    newest = db.scalar(select(Order).order_by(Order.id.desc()))
    newest.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    db.commit()
