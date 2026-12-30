"""Updates the database tables to match the code, without losing data."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, text

ALEMBIC_INI = Path(__file__).resolve().parent.parent / "alembic.ini"

# Any fixed number works, as long as nothing else in this database uses it.
MIGRATION_LOCK = 8250001


def run_migrations(engine: Engine, revision: str = "head") -> None:
    """Runs every migration this database hasn't had yet, or none if one fails."""
    config = Config(ALEMBIC_INI)
    with engine.begin() as connection:
        # If two servers start together, the second waits, then finds nothing to do.
        connection.execute(text("SELECT pg_advisory_xact_lock(:k)"), {"k": MIGRATION_LOCK})
        config.attributes["connection"] = connection
        command.upgrade(config, revision)
