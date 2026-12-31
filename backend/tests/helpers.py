"""Things several test files do."""

from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select, update

from app.models import Order, User
from app.providers.base import ProviderError
from app.providers.simulated import SimulatedProvider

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


def log_in_as_admin(client, db):
    """Signs up a user called boss and makes them an admin."""
    log_in_as(client, "boss")
    db.execute(update(User).where(User.name == "boss").values(is_admin=True))
    db.commit()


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


def end_deal(db, deal):
    """Lets the deal's timer run out."""
    deal.ends_at = datetime.now(timezone.utc) - timedelta(seconds=1)
    db.commit()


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
        self.loses_answers = False
        self.refunds = []

    def refund(self, payment_id, amount, key):
        if self.is_down:
            raise ProviderError("down")
        self.refunds.append((payment_id, amount, key))
        if self.loses_answers:
            raise ProviderError("sent the money, but the answer got lost")
        return super().refund(payment_id, amount, key)
