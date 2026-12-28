from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.config import settings

# The engine manages the connections to PostgreSQL. The app has one engine.
engine = create_engine(
    settings.app_database_url(),
    # Neon's free database sleeps when idle and takes a few seconds to wake.
    connect_args={"connect_timeout": 10},
    # Check a pooled connection still works before using it (Neon closes idle ones).
    pool_pre_ping=True,
)

# Creates sessions. A session is one conversation with the database.
SessionLocal = sessionmaker(bind=engine)


def get_db():
    """Gives each request its own session and closes it afterwards."""
    with SessionLocal() as db:
        yield db
