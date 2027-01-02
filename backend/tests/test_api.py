import pytest

# The JSON we expect for the deal fixture in conftest.py.
EXPECTED_DEAL = {
    "id": 1,
    "name": "Test Lamp",
    "category": "Home",
    "image": "/images/lamp.svg",
    "normalPrice": 99900,
    "lowestGroupPrice": 60000,
    "priceLevels": [
        {"people": 50, "price": 60000},
        {"people": 10, "price": 80000},
    ],
    "peopleJoined": 12,
    "endsAt": "2030-01-01T12:00:00Z",  # 17:30 in India is 12:00 UTC
    "isOpen": True,
    "result": None,
    "finalPrice": None,
    "currentPrice": 80000,
    "stockLeft": 5,
    "joinPrice": 80000,
    "shippingPrice": 4900,
    "totalPrice": 84900,
}


def test_health(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_list_deals(client, deal):
    response = client.get("/api/deals")

    assert response.status_code == 200
    assert response.json() == [EXPECTED_DEAL]



def test_get_deal(client, deal):
    response = client.get("/api/deals/1")

    assert response.status_code == 200
    assert response.json() == EXPECTED_DEAL



@pytest.mark.parametrize(
    ("people", "current_price", "join_price"),
    [
        (9, None, 80000),  # no group price yet, so joining costs the first one
        (10, 80000, 80000),
        (49, 80000, 80000),
        (50, 60000, 60000),
        (120, 60000, 60000),
    ],
)
def test_prices_follow_the_people_joined(
    client, db, deal, people, current_price, join_price
):
    deal.starting_people = people
    db.commit()

    body = client.get("/api/deals/1").json()
    assert (body["currentPrice"], body["joinPrice"]) == (current_price, join_price)
    assert body["totalPrice"] == join_price + 4900


def test_get_deal_not_found(client):
    response = client.get("/api/deals/999")

    assert response.status_code == 404
    assert response.json() == {"detail": "Deal not found"}
