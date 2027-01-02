from datetime import timedelta

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import text

from app.config import settings
from app.migrate import run_migrations
from app.models import Base
from app.seed import SAMPLE_PRODUCTS
from tests.conftest import connect_to_test_database


@pytest.fixture
def empty_database():
    engine = connect_to_test_database(f"{settings.postgres_db}_migrations_test")
    with engine.begin() as connection:
        connection.execute(text("DROP SCHEMA public CASCADE"))
        connection.execute(text("CREATE SCHEMA public"))
    yield engine
    engine.dispose()


def assert_matches_models(engine):
    with engine.connect() as connection:
        context = MigrationContext.configure(connection)
        assert compare_metadata(context, Base.metadata) == []


def test_new_database_matches_the_models(empty_database):
    run_migrations(empty_database)

    assert_matches_models(empty_database)


def test_live_database_is_updated_without_losing_data(empty_database):
    # Make a database like the live one was: the first tables, without Alembic.
    run_migrations(empty_database, "0001")
    with empty_database.begin() as connection:
        connection.execute(text("DROP TABLE alembic_version"))
        connection.execute(
            text(
                "INSERT INTO users (name, email, password_hash, is_admin)"
                " VALUES ('Asha', 'asha@example.com', 'hash', true);"
                "INSERT INTO products (name, category, image, normal_price)"
                " VALUES ('Lamp', 'Home', '/lamp.svg', 99900);"
                "INSERT INTO deals (product_id, people_joined, ends_at)"
                " VALUES (1, 112, '2030-01-01T12:00:00Z');"
                "INSERT INTO price_levels (deal_id, people, price)"
                " VALUES (1, 10, 80000)"
            )
        )

    run_migrations(empty_database)
    run_migrations(empty_database)  # every server start runs it again

    assert_matches_models(empty_database)
    with empty_database.connect() as connection:
        user = connection.execute(text("SELECT email, is_admin FROM users")).one()
        deal = connection.execute(
            text("SELECT people_joined, stock FROM deals WHERE id = 1")
        ).one()
        price = connection.scalar(text("SELECT price FROM price_levels WHERE id = 1"))
    assert tuple(user) == ("asha@example.com", True)
    assert tuple(deal) == (112, 100)
    assert price == 80000


def test_orders_survive_the_payments_update(empty_database):
    run_migrations(empty_database, "0002")
    with empty_database.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO users (name, email, password_hash, is_admin)"
                " VALUES ('Asha', 'asha@example.com', 'hash', false);"
                "INSERT INTO products (name, category, image, normal_price)"
                " VALUES ('Lamp', 'Home', '/lamp.svg', 99900);"
                "INSERT INTO deals (product_id, people_joined, ends_at, stock)"
                " VALUES (1, 112, '2030-01-01T12:00:00Z', 100);"
                "INSERT INTO orders (user_id, deal_id, status, item_price,"
                " shipping_price, name, phone, address, pincode, created_at, expires_at)"
                " VALUES (1, 1, 'pending', 80000, 4900, 'Asha', '9876543210',"
                " '12 MG Road', '560038', now(), now())"
            )
        )

    run_migrations(empty_database, "0003")

    with empty_database.connect() as connection:
        order = connection.execute(text("SELECT status, item_price FROM orders")).one()
    assert tuple(order) == ("pending", 80000)


def test_deals_and_orders_survive_the_closing_update(empty_database):
    run_migrations(empty_database, "0004")
    with empty_database.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO users (name, email, password_hash, is_admin)"
                " VALUES ('Asha', 'asha@example.com', 'hash', false);"
                "INSERT INTO products (name, category, image, normal_price)"
                " VALUES ('Lamp', 'Home', '/lamp.svg', 99900);"
                "INSERT INTO deals (product_id, people_joined, ends_at, stock)"
                " VALUES (1, 34, '2020-01-01T12:00:00Z', 100);"
                "INSERT INTO orders (user_id, deal_id, status, item_price,"
                " shipping_price, name, phone, address, pincode, created_at, expires_at)"
                " VALUES (1, 1, 'paid', 80000, 4900, 'Asha', '9876543210',"
                " '12 MG Road', '560038', now(), now());"
                "INSERT INTO payments (order_id, provider, reference,"
                " provider_payment_id, amount, status, created_at, paid_at)"
                " VALUES (1, 'simulated', 'sim_1', 'pay_1', 84900, 'paid', now(), now())"
            )
        )
        tables = ["users", "products", "orders", "payments"]
        before = [connection.execute(text(f"SELECT * FROM {t}")).all() for t in tables]

    run_migrations(empty_database, "0006")

    with empty_database.connect() as connection:
        delivery = connection.scalar(text("SELECT delivery_status FROM orders"))
        # Compare the columns that existed before. New ones are added at the end.
        after = [
            [row[: len(old[0])] for row in connection.execute(text(f"SELECT * FROM {t}"))]
            for t, old in zip(tables, before)
        ]
        deal = connection.execute(
            text("SELECT people_joined, stock, closed_at, result FROM deals")
        ).one()
    assert after == before
    assert delivery is None
    # Even an ended deal isn't closed by the update: its first visitor does that.
    assert tuple(deal) == (34, 100, None, None)


def test_deals_get_a_copy_of_their_products_details(empty_database):
    run_migrations(empty_database, "0006")
    with empty_database.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO users (name, email, password_hash, is_admin)"
                " VALUES ('Asha', 'asha@example.com', 'hash', false);"
                "INSERT INTO products (name, category, image, normal_price) VALUES"
                " ('Lamp', 'Home', '/lamp.svg', 99900),"
                " ('Serum', 'Beauty', '/serum.svg', 79950);"
                # A closed deal, its next round, and another product's deal.
                "INSERT INTO deals (product_id, people_joined, ends_at, stock,"
                " closed_at, final_people, result, final_price) VALUES"
                " (1, 34, '2026-12-01T12:00:00Z', 100, now(), 35, 'first_price', 80000),"
                " (1, 34, '2030-01-01T12:00:00Z', 100, NULL, NULL, NULL, NULL),"
                " (2, 15, '2030-01-01T12:00:00Z', 100, NULL, NULL, NULL, NULL);"
                "INSERT INTO price_levels (deal_id, people, price)"
                " VALUES (1, 10, 80000), (2, 10, 80000), (3, 10, 59950);"
                "INSERT INTO orders (user_id, deal_id, status, item_price,"
                " shipping_price, name, phone, address, pincode, created_at, expires_at)"
                " VALUES (1, 1, 'paid', 80000, 4900, 'Asha', '9876543210',"
                " '12 MG Road', '560038', now(), now())"
            )
        )
        tables = ["users", "products", "deals", "price_levels", "orders"]
        read = "SELECT * FROM {} ORDER BY id"
        before = [connection.execute(text(read.format(t))).all() for t in tables]

    run_migrations(empty_database, "0007")

    with empty_database.connect() as connection:
        # Compare the columns that existed before. New ones are added at the end.
        after = [
            [row[: len(old[0])] for row in connection.execute(text(read.format(t)))]
            for t, old in zip(tables, before)
        ]
        details = connection.execute(
            text(
                "SELECT product_name, category, image, normal_price"
                " FROM deals ORDER BY id"
            )
        ).all()
    assert after == before
    lamp, serum = ("Lamp", "Home", "/lamp.svg", 99900), ("Serum", "Beauty", "/serum.svg", 79950)
    assert [tuple(row) for row in details] == [lamp, lamp, serum]


def test_new_products_are_added_without_touching_what_people_did(empty_database):
    run_migrations(empty_database, "0007")
    with empty_database.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO users (name, email, password_hash, is_admin)"
                " VALUES ('Asha', 'asha@example.com', 'hash', false);"
                # A sample product, and two an admin made. One has a new sample's name.
                "INSERT INTO products (name, category, image, normal_price) VALUES"
                " ('Desk Lamp', 'Home', '/images/lamp.svg', 99900),"
                " ('Yoga Mat', 'Fitness', 'https://example.com/mat.jpg', 50000),"
                " ('Poster', 'Art', 'https://example.com/poster.jpg', 70000);"
                # A closed deal with a paid order, and the next round.
                "INSERT INTO deals (product_id, product_name, category, image,"
                " normal_price, people_joined, stock, ends_at, closed_at,"
                " final_people, result, final_price) VALUES"
                " (1, 'Desk Lamp', 'Home', '/images/lamp.svg', 99900, 112, 100,"
                " '2026-12-01T12:00:00Z', now(), 113, 'lower_price', 60000),"
                " (1, 'Desk Lamp', 'Home', '/images/lamp.svg', 99900, 112, 100,"
                " '2030-01-01T12:00:00Z', NULL, NULL, NULL, NULL);"
                "INSERT INTO price_levels (deal_id, people, price)"
                " VALUES (1, 10, 80000), (1, 50, 60000), (2, 10, 80000), (2, 50, 60000);"
                "INSERT INTO orders (user_id, deal_id, status, item_price,"
                " shipping_price, name, phone, address, pincode, created_at, expires_at)"
                " VALUES (1, 1, 'paid', 80000, 4900, 'Asha', '9876543210',"
                " '12 MG Road', '560038', now(), now()),"
                " (1, 2, 'paid', 80000, 4900, 'Asha', '9876543210',"
                " '12 MG Road', '560038', now(), now())"
            )
        )
        # Everything that must stay exactly the same.
        unchanged = [
            "SELECT * FROM users",
            "SELECT * FROM orders ORDER BY id",
            "SELECT * FROM deals WHERE id = 1",
            "SELECT people_joined, stock, ends_at, normal_price FROM deals WHERE id = 2",
            "SELECT * FROM price_levels WHERE id <= 4 ORDER BY id",
            "SELECT * FROM products WHERE id IN (2, 3) ORDER BY id",
        ]
        before = [connection.execute(text(query)).all() for query in unchanged]

    run_migrations(empty_database)
    run_migrations(empty_database)  # every server start runs it again

    assert_matches_models(empty_database)
    with empty_database.connect() as connection:
        after = [connection.execute(text(query)).all() for query in unchanged]
        lamp = "SELECT category, image FROM {} WHERE id = {}"
        product = connection.execute(text(lamp.format("products", 1))).one()
        open_deal = connection.execute(text(lamp.format("deals", 2))).one()
        products = connection.scalar(text("SELECT count(*) FROM products"))
        new_deals = connection.execute(
            text(
                "SELECT d.product_name, d.category, d.image, d.normal_price,"
                " d.people_joined, max(l.price), min(l.price), d.ends_at - now()"
                " FROM deals d JOIN price_levels l ON l.deal_id = d.id"
                " WHERE d.id > 2 GROUP BY d.id ORDER BY d.id"
            )
        ).all()

    assert after == before
    photo = ("Home and kitchen", "/images/lamp.webp")
    assert (tuple(product), tuple(open_deal)) == (photo, photo)
    # 16 new ones, minus the Yoga Mat that an admin already had.
    assert (products, len(new_deals)) == (3 + 15, 15)
    assert all(timedelta(days=2) < deal[-1] < timedelta(days=15) for deal in new_deals)

    # The seed script resets these deals, so both must describe the same products.
    samples = [
        (
            s["name"],
            s["category"],
            s["image"],
            s["normal_price"],
            s["starting_people"],
            s["price_levels"][10],
            s["price_levels"][50],
        )
        for s in SAMPLE_PRODUCTS[8:]
        if s["name"] != "Yoga Mat"
    ]
    assert [tuple(deal[:-1]) for deal in new_deals] == samples


def add_speaker_deals(engine):
    """A closed deal and the open next round of the speaker, each with a paid order."""
    with engine.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO users (name, email, password_hash, is_admin)"
                " VALUES ('Asha', 'asha@example.com', 'hash', false);"
                "UPDATE deals SET closed_at = now(), final_people = 52,"
                " result = 'lower_price', final_price = 129900"
                " WHERE product_name = 'Wooden Bluetooth Speaker';"
                "INSERT INTO deals (product_id, product_name, category, image,"
                " normal_price, people_joined, stock, ends_at)"
                " SELECT product_id, product_name, category, image, normal_price,"
                " 60, stock, '2030-01-01T12:00:00Z' FROM deals"
                " WHERE product_name = 'Wooden Bluetooth Speaker';"
                "INSERT INTO orders (user_id, deal_id, status, item_price,"
                " shipping_price, name, phone, address, pincode, created_at, expires_at)"
                " SELECT 1, id, 'paid', 169900, 4900, 'Asha', '9876543210',"
                " '12 MG Road', '560038', now(), now() FROM deals"
                " WHERE product_name = 'Wooden Bluetooth Speaker'"
            )
        )


SPEAKER_NAMES = (
    "SELECT d.product_name, p.name FROM deals d JOIN products p ON p.id = d.product_id"
    " WHERE d.image = '/images/speaker.webp' ORDER BY d.id"
)


def test_speaker_is_renamed_without_touching_closed_deals_or_orders(empty_database):
    run_migrations(empty_database, "0008")
    add_speaker_deals(empty_database)
    unchanged = [
        "SELECT * FROM orders ORDER BY id",
        "SELECT * FROM price_levels ORDER BY id",
        "SELECT * FROM deals WHERE closed_at IS NOT NULL",
        "SELECT * FROM products WHERE image <> '/images/speaker.webp' ORDER BY id",
        "SELECT id, normal_price, people_joined, stock, ends_at FROM deals ORDER BY id",
    ]
    with empty_database.connect() as connection:
        before = [connection.execute(text(query)).all() for query in unchanged]

    run_migrations(empty_database)
    run_migrations(empty_database)  # every server start runs it again

    with empty_database.connect() as connection:
        after = [connection.execute(text(query)).all() for query in unchanged]
        names = [tuple(row) for row in connection.execute(text(SPEAKER_NAMES))]
    assert after == before
    assert [row.item_price for row in after[0]] == [169900, 169900]
    old, new = "Wooden Bluetooth Speaker", "Walnut Bookshelf Speaker"
    assert names == [(old, new), (new, new)]


def test_speaker_keeps_its_name_if_an_admin_already_uses_the_new_one(empty_database):
    run_migrations(empty_database, "0008")
    with empty_database.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO products (name, category, image, normal_price) VALUES"
                " ('Walnut Bookshelf Speaker', 'Electronics', '/mine.jpg', 99900)"
            )
        )

    run_migrations(empty_database)

    with empty_database.connect() as connection:
        names = [tuple(row) for row in connection.execute(text(SPEAKER_NAMES))]
    assert names == [("Wooden Bluetooth Speaker", "Wooden Bluetooth Speaker")]
