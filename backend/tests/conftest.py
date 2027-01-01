import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.main import app
from app.models import Base, Deal, PriceLevel, Product
from app.providers import get_provider
from tests.helpers import CountingProvider

# Tests never use the development database, only this separate one.
TEST_DB = f"{settings.postgres_db}_test"


def connect_to_test_database(name):
    """Creates this test database if it doesn't exist, then connects to it."""
    assert name.endswith("_test"), f"Refusing to run tests on {name}"

    # CREATE DATABASE has to run from another database and outside a transaction.
    admin_engine = create_engine(
        settings.database_url("postgres"), isolation_level="AUTOCOMMIT"
    )
    with admin_engine.connect() as connection:
        exists = connection.scalar(
            text("SELECT 1 FROM pg_database WHERE datname = :name"), {"name": name}
        )
        if not exists:
            connection.execute(text(f'CREATE DATABASE "{name}"'))
    admin_engine.dispose()

    return create_engine(settings.database_url(name))


@pytest.fixture(scope="session")
def test_engine():
    engine = connect_to_test_database(TEST_DB)
    yield engine
    engine.dispose()


@pytest.fixture
def db(test_engine):
    """A session connected to the test database, with empty tables."""
    with Session(test_engine) as session:
        # Safety check: stop if this is somehow not a test database.
        name = session.scalar(text("SELECT current_database()"))
        assert name.endswith("_test"), f"Refusing to run tests on {name}"

    # Start every test with fresh, empty tables.
    Base.metadata.drop_all(test_engine)
    Base.metadata.create_all(test_engine)

    with Session(test_engine) as session:
        yield session


@pytest.fixture
def deal(db):
    """One saved deal. Its price levels are added smallest first on purpose."""
    india_time = timezone(timedelta(hours=5, minutes=30))
    deal = Deal(
        starting_people=12,
        stock=5,
        ends_at=datetime(2030, 1, 1, 17, 30, tzinfo=india_time),
        price_levels=[
            PriceLevel(people=10, price=80000),
            PriceLevel(people=50, price=60000),
        ],
    )
    deal.copy_product(
        Product(
            name="Test Lamp",
            category="Home",
            image="/images/lamp.svg",
            normal_price=99900,
        )
    )
    db.add(deal)
    db.commit()
    return deal


@pytest.fixture
def provider():
    """The simulated payment provider, with a secret only the tests use."""
    return CountingProvider()


@pytest.fixture
def client(db, provider):
    """Calls the API, using the test database and the test provider."""
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_provider] = lambda: provider
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def run_together(db, deal, provider, test_engine):
    """Returns a function that runs several requests at exactly the same time."""

    # Like the real server: every request has its own database connection.
    def separate_sessions():
        with Session(test_engine) as session:
            yield session

    def run(requests, while_locked=None):
        """while_locked(session) makes a change just before the lock is released."""
        with ThreadPoolExecutor(len(requests)) as pool:
            with Session(test_engine) as blocker:
                # Hold the deal's lock, so every request has to stop and wait for it.
                blocker.get(Deal, deal.id, with_for_update=True)
                results = [pool.submit(request) for request in requests]
                wait_until_blocked(len(requests))
                if while_locked:
                    while_locked(blocker)
                    blocker.commit()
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
        pytest.fail("The requests never waited for the deal's lock")

    app.dependency_overrides[get_db] = separate_sessions
    app.dependency_overrides[get_provider] = lambda: provider
    yield run
    app.dependency_overrides.clear()
