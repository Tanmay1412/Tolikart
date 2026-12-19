from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.config import settings

# The engine manages the connections to PostgreSQL. The app has one engine.
engine = create_engine(
    settings.database_url(settings.postgres_db),
    connect_args={"connect_timeout": 5},
)

# Creates sessions. A session is one conversation with the database.
SessionLocal = sessionmaker(bind=engine)


def get_db():
    """Gives each request its own session and closes it afterwards."""
    with SessionLocal() as db:
        yield db
